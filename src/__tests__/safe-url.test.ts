import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assertSafeUrl,
  createPinnedLookup,
  embeddedIpv4FromIpv6,
  expandIpv6,
  followSafely,
  isFakeIpAddress,
  isPrivateAddress,
  pickPinnedAddress,
  pinnedFetch,
  resetUndiciCacheForTests,
  setUndiciForTests,
  UnsafeUrlError,
} from "../engine/safe-url.js";

const pub = async () => ["93.184.216.34"];
const priv = async () => ["10.0.0.5"];

describe("isPrivateAddress IPv4", () => {
  it("blocks private, loopback, link-local, CGNAT, metadata and reserved ranges", () => {
    for (const ip of [
      "0.0.0.0",
      "10.1.2.3",
      "127.0.0.1",
      "100.64.0.1",
      "100.127.255.254",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "198.18.0.1",
      "198.19.255.255",
      "224.0.0.1",
      "255.255.255.255",
    ]) {
      assert.equal(isPrivateAddress(ip), true, ip);
    }
  });

  it("allows public IPv4", () => {
    for (const ip of ["1.1.1.1", "8.8.8.8", "93.184.216.34", "100.63.255.255", "100.128.0.1"]) {
      assert.equal(isPrivateAddress(ip), false, ip);
    }
  });
});

describe("isPrivateAddress IPv6 allowlist", () => {
  it("rejects loopback, unspecified, link-local, ULA, site-local and multicast", () => {
    for (const ip of [
      "::",
      "::1",
      "fe80::1",
      "fe80::abcd:1",
      "febf:ffff::1",
      "fc00::1",
      "fd12:3456:789a::1",
      "fec0::1",
      "feff::1",
      "ff02::1",
      "ff00::",
    ]) {
      assert.equal(isPrivateAddress(ip), true, ip);
    }
  });

  it("rejects documentation 2001:db8::/32", () => {
    assert.equal(isPrivateAddress("2001:db8::1"), true);
    assert.equal(isPrivateAddress("2001:db8:ffff::"), true);
  });

  it("rejects non-global-unicast ranges outside 2000::/3", () => {
    for (const ip of ["::2", "100::1", "5f00::1", "4000::1", "8000::1", "a000::1", "c000::1"]) {
      assert.equal(isPrivateAddress(ip), true, ip);
    }
  });

  it("allows global unicast in 2000::/3 (excluding documentation)", () => {
    for (const ip of [
      "2001:4860:4860::8888",
      "2606:4700:4700::1111",
      "2a00:1450:4001::1",
      "3ffe::1",
    ]) {
      assert.equal(isPrivateAddress(ip), false, ip);
    }
  });
});

describe("embedded IPv4 transition mechanisms", () => {
  it("expands IPv6 and unpacks IPv4-mapped dotted and hex forms", () => {
    assert.ok(expandIpv6("::ffff:10.0.0.1"));
    assert.equal(embeddedIpv4FromIpv6("::ffff:10.0.0.1"), "10.0.0.1");
    assert.equal(embeddedIpv4FromIpv6("::ffff:0a00:0001"), "10.0.0.1");
    assert.equal(embeddedIpv4FromIpv6("0:0:0:0:0:ffff:c000:0201"), "192.0.2.1");
    assert.equal(isPrivateAddress("::ffff:127.0.0.1"), true);
    assert.equal(isPrivateAddress("::ffff:169.254.169.254"), true);
    assert.equal(isPrivateAddress("::ffff:8.8.8.8"), false);
    assert.equal(isPrivateAddress("::ffff:0808:0808"), false);
  });

  it("unpacks IPv4-compatible ::/96 embeddings", () => {
    assert.equal(embeddedIpv4FromIpv6("::10.0.0.1"), "10.0.0.1");
    assert.equal(embeddedIpv4FromIpv6("::c0a8:0001"), "192.168.0.1");
    assert.equal(isPrivateAddress("::10.0.0.1"), true);
    assert.equal(isPrivateAddress("::8.8.4.4"), false);
    // :: and ::1 stay special, not treated as IPv4-compatible embeddings
    assert.equal(embeddedIpv4FromIpv6("::"), null);
    assert.equal(embeddedIpv4FromIpv6("::1"), null);
  });

  it("unpacks NAT64 64:ff9b::/96 and 64:ff9b:1::/48", () => {
    assert.equal(embeddedIpv4FromIpv6("64:ff9b::10.0.0.1"), "10.0.0.1");
    assert.equal(embeddedIpv4FromIpv6("64:ff9b::808:808"), "8.8.8.8");
    assert.equal(isPrivateAddress("64:ff9b::10.0.0.1"), true);
    assert.equal(isPrivateAddress("64:ff9b::808:808"), false);

    // /48 embedding: prefix 64:ff9b:1 + v4 bytes with u-byte gap
    // 10.0.0.1 → hextets [0x64, 0xff9b, 0x1, 0x0a00, 0x0000, 0x0100, 0, 0]
    assert.equal(embeddedIpv4FromIpv6("64:ff9b:1:a00:0:100::"), "10.0.0.1");
    assert.equal(isPrivateAddress("64:ff9b:1:a00:0:100::"), true);
    // 8.8.8.8 → hextets [0x64, 0xff9b, 0x1, 0x0808, 0x0008, 0x0800, 0, 0]
    assert.equal(embeddedIpv4FromIpv6("64:ff9b:1:808:8:800::"), "8.8.8.8");
    assert.equal(isPrivateAddress("64:ff9b:1:808:8:800::"), false);
  });

  it("unpacks 6to4 2002::/16 embeddings", () => {
    // 2002:0a00:0001:: → 10.0.0.1
    assert.equal(embeddedIpv4FromIpv6("2002:0a00:0001::"), "10.0.0.1");
    assert.equal(isPrivateAddress("2002:0a00:0001::1"), true);
    // 2002:0808:0808:: → 8.8.8.8
    assert.equal(embeddedIpv4FromIpv6("2002:0808:0808::"), "8.8.8.8");
    assert.equal(isPrivateAddress("2002:0808:0808::1"), false);
  });

  it("unpacks Teredo 2001:0000::/32 embeddings (XOR client IPv4)", () => {
    // Client 10.0.0.1 → XOR → f5ff:fffe in last 32 bits
    assert.equal(embeddedIpv4FromIpv6("2001:0:0:0:0:0:f5ff:fffe"), "10.0.0.1");
    assert.equal(isPrivateAddress("2001:0:0:0:0:0:f5ff:fffe"), true);
    // Client 8.8.8.8 → XOR → f7f7:f7f7
    assert.equal(embeddedIpv4FromIpv6("2001:0000:0:0:0:0:f7f7:f7f7"), "8.8.8.8");
    assert.equal(isPrivateAddress("2001:0:0:0:0:0:f7f7:f7f7"), false);
  });
});

describe("assertSafeUrl", () => {
  it("rejects private, loopback, metadata and non-http targets", async () => {
    for (const u of [
      "http://localhost/",
      "http://127.0.0.1/",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "http://[fc00::1]/",
      "http://[fe80::1]/",
      "http://[2001:db8::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://[2002:0a00:0001::1]/",
      "http://foo.internal/",
      "file:///etc/passwd",
      "ftp://example.com/",
    ]) {
      await assert.rejects(assertSafeUrl(u, pub), UnsafeUrlError, u);
    }
  });

  it("rejects hosts that resolve to private addresses", async () => {
    await assert.rejects(assertSafeUrl("https://evil.example/", priv), UnsafeUrlError);
  });

  it("rejects hosts that resolve to unsafe IPv6 embeddings", async () => {
    await assert.rejects(
      assertSafeUrl("https://evil.example/", async () => ["64:ff9b::10.0.0.1"]),
      UnsafeUrlError
    );
    await assert.rejects(
      assertSafeUrl("https://evil.example/", async () => ["2002:7f00:0001::1"]),
      UnsafeUrlError
    );
  });

  it("explains fake-IP proxy DNS (198.18.0.0/15) and names the workaround", async () => {
    const fake = async () => ["198.18.0.42"];
    await assert.rejects(assertSafeUrl("https://example.com/", fake), (e: Error) => {
      assert.ok(e instanceof UnsafeUrlError);
      assert.match(e.message, /fake-IP/);
      assert.match(e.message, /WEBCRAWL_ALLOW_PRIVATE_URLS=true/);
      return true;
    });
    await assert.rejects(assertSafeUrl("https://evil.example/", priv), (e: Error) => {
      assert.doesNotMatch(e.message, /fake-IP/);
      return true;
    });
    assert.equal(isFakeIpAddress("198.19.255.1"), true);
    assert.equal(isFakeIpAddress("::ffff:198.18.0.1"), true);
    assert.equal(isFakeIpAddress("198.20.0.1"), false);
  });

  it("still allows fake-IP addresses when WEBCRAWL_ALLOW_PRIVATE_URLS=true", async () => {
    process.env.WEBCRAWL_ALLOW_PRIVATE_URLS = "true";
    try {
      const { url } = await assertSafeUrl("https://example.com/", async () => ["198.18.0.42"]);
      assert.equal(url.hostname, "example.com");
    } finally {
      delete process.env.WEBCRAWL_ALLOW_PRIVATE_URLS;
    }
  });

  it("accepts public hosts and returns validated addresses", async () => {
    const { url, addresses } = await assertSafeUrl("https://example.com/a", pub);
    assert.equal(url.hostname, "example.com");
    assert.deepEqual(addresses, ["93.184.216.34"]);
  });

  it("returns the literal IP when the host is already an address", async () => {
    const { addresses } = await assertSafeUrl("https://1.1.1.1/", async () => {
      throw new Error("resolver should not run for IP literals");
    });
    assert.deepEqual(addresses, ["1.1.1.1"]);
  });
});

describe("followSafely", () => {
  it("blocks a redirect hop to an internal address", async () => {
    const calls: string[] = [];
    await assert.rejects(
      followSafely(
        "https://example.com/",
        async (u) => {
          calls.push(u);
          return { status: 302, headers: { location: "http://169.254.169.254/" } };
        },
        async (h) => (h === "example.com" ? ["93.184.216.34"] : [h])
      ),
      UnsafeUrlError
    );
    assert.deepEqual(calls, ["https://example.com/"]);
  });

  it("blocks a redirect hop to an unsafe IPv6 embedding", async () => {
    await assert.rejects(
      followSafely(
        "https://example.com/",
        async () => ({
          status: 302,
          headers: { location: "http://[::ffff:192.168.0.1]/" },
        }),
        pub
      ),
      UnsafeUrlError
    );
  });

  it("follows safe redirects and returns the final URL with addresses", async () => {
    const seen: string[][] = [];
    const { res, finalUrl, addresses } = await followSafely(
      "https://a.example/",
      async (u, addrs): Promise<{ status: number; headers: Record<string, string> }> => {
        seen.push(addrs);
        return u === "https://a.example/"
          ? { status: 301, headers: { location: "/b" } }
          : { status: 200, headers: {} };
      },
      pub
    );
    assert.equal(res.status, 200);
    assert.equal(finalUrl, "https://a.example/b");
    assert.deepEqual(addresses, ["93.184.216.34"]);
    assert.deepEqual(seen, [["93.184.216.34"], ["93.184.216.34"]]);
  });

  it("stops redirect loops", async () => {
    await assert.rejects(
      followSafely(
        "https://a.example/",
        async () => ({ status: 302, headers: { location: "/" } }),
        pub
      ),
      /Too many redirects/
    );
  });
});

describe("connect-time IP pinning", () => {
  it("pickPinnedAddress prefers IPv4 over IPv6", () => {
    assert.deepEqual(pickPinnedAddress(["2606:4700::1", "1.1.1.1"]), {
      address: "1.1.1.1",
      family: 4,
    });
    assert.deepEqual(pickPinnedAddress(["2606:4700::1"]), {
      address: "2606:4700::1",
      family: 6,
    });
    assert.equal(pickPinnedAddress(["10.0.0.1"]), null);
  });

  it("createPinnedLookup always returns the validated address", () => {
    const lookup = createPinnedLookup(["1.1.1.1", "2606:4700::1"]);
    let single: { address: string; family: number } | undefined;
    lookup("evil.example", {}, (err, address, family) => {
      assert.equal(err, null);
      single = { address: address as string, family: family as number };
    });
    assert.deepEqual(single, { address: "1.1.1.1", family: 4 });

    let all: Array<{ address: string; family: number }> | undefined;
    lookup("evil.example", { all: true }, (err, address) => {
      assert.equal(err, null);
      all = address as Array<{ address: string; family: number }>;
    });
    assert.deepEqual(all, [{ address: "1.1.1.1", family: 4 }]);
  });

  it("pinnedFetch uses undici Agent lookup so DNS cannot rebind", async () => {
    const lookups: string[] = [];
    const fakeAgentInstances: Array<{ closed: boolean; lookup: unknown }> = [];

    class FakeAgent {
      closed = false;
      opts: { connect: { lookup: (...args: unknown[]) => void } };
      constructor(opts: { connect: { lookup: (...args: unknown[]) => void } }) {
        this.opts = opts;
        fakeAgentInstances.push({ closed: false, lookup: opts.connect.lookup });
      }
      close() {
        this.closed = true;
        fakeAgentInstances[fakeAgentInstances.length - 1].closed = true;
        return Promise.resolve();
      }
    }

    const fakeFetch = async (url: string, init: { dispatcher?: FakeAgent }) => {
      const agent = init.dispatcher;
      assert.ok(agent);
      await new Promise<void>((resolve, reject) => {
        agent.opts.connect.lookup(
          "rebinding.example",
          { all: true },
          (err: Error | null, result: string | Array<{ address: string; family: number }>) => {
            if (err) return reject(err);
            const rows = result as Array<{ address: string; family: number }>;
            lookups.push(rows[0].address);
            resolve();
          }
        );
      });
      return {
        status: 200,
        ok: true,
        headers: new Headers(),
        url,
        arrayBuffer: async () => new ArrayBuffer(0),
      };
    };

    setUndiciForTests({
      Agent: FakeAgent,
      fetch: fakeFetch,
    } as unknown as typeof import("undici"));

    try {
      const res = await pinnedFetch("https://rebinding.example/", ["93.184.216.34", "1.1.1.1"]);
      assert.equal(res.status, 200);
      assert.deepEqual(lookups, ["93.184.216.34"]);
      assert.equal(fakeAgentInstances[0]?.closed, true);
    } finally {
      resetUndiciCacheForTests();
    }
  });

  it("pinnedFetch falls back to global fetch when undici is unavailable", async () => {
    setUndiciForTests(null);
    const originalFetch = globalThis.fetch;
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      return new Response("ok", { status: 200 });
    }) as typeof fetch;
    try {
      const res = await pinnedFetch("https://example.com/", ["1.1.1.1"]);
      assert.equal(res.status, 200);
      assert.equal(called, true);
    } finally {
      globalThis.fetch = originalFetch;
      resetUndiciCacheForTests();
    }
  });
});
