import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cvss3BaseScore,
  extractCveIdsFromText,
  mergeCveRecords,
  normalizeCveId,
  parseNvdCve,
  parseOsvVuln,
  severityFromScore,
  sortCveRecords,
  type CveRecord,
} from "../extract/cve.js";
import { resolveCategory } from "../search/catalog.js";
import { toDemoCards } from "../demo.js";

test("cvss3BaseScore matches FIRST reference scores", () => {
  assert.equal(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H"), 10);
  assert.equal(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"), 9.8);
  assert.equal(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"), 7.5);
  assert.equal(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:L/A:N"), 5.4);
  assert.equal(cvss3BaseScore("CVSS:4.0/AV:N/AC:L"), undefined);
  assert.equal(cvss3BaseScore("garbage"), undefined);
});

test("severityFromScore uses CVSS bands", () => {
  assert.equal(severityFromScore(9.0), "critical");
  assert.equal(severityFromScore(7.5), "high");
  assert.equal(severityFromScore(4.0), "medium");
  assert.equal(severityFromScore(0.1), "low");
  assert.equal(severityFromScore(0), "none");
  assert.equal(severityFromScore(undefined), undefined);
});

test("extractCveIdsFromText normalizes and dedupes", () => {
  assert.deepEqual(
    extractCveIdsFromText("see cve-2024-3094 and CVE-2024-3094, also CVE-2021-44228"),
    ["CVE-2024-3094", "CVE-2021-44228"]
  );
  assert.equal(normalizeCveId(" cve-2024-3094 "), "CVE-2024-3094");
});

const nvdXz = {
  cve: {
    id: "CVE-2024-3094",
    published: "2024-03-29T17:15:21.150",
    lastModified: "2025-02-06T09:15:10.820",
    descriptions: [{ lang: "en", value: "Malicious code was discovered in the upstream tarballs of xz, starting with version 5.6.0." }],
    metrics: {
      cvssMetricV31: [
        {
          type: "Secondary",
          cvssData: { version: "3.1", vectorString: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H", baseScore: 10.0, baseSeverity: "CRITICAL" },
        },
      ],
    },
    weaknesses: [{ description: [{ lang: "en", value: "CWE-506" }] }],
    configurations: [
      {
        nodes: [
          {
            cpeMatch: [
              { vulnerable: true, criteria: "cpe:2.3:a:tukaani:xz:5.6.0:*:*:*:*:*:*:*" },
              { vulnerable: true, criteria: "cpe:2.3:a:tukaani:xz:5.6.1:*:*:*:*:*:*:*" },
            ],
          },
        ],
      },
    ],
    references: [{ url: "https://www.openwall.com/lists/oss-security/2024/03/29/4" }],
  },
};

test("parseNvdCve extracts score, CWE, affected products and references", () => {
  const r = parseNvdCve(nvdXz)!;
  assert.equal(r.id, "CVE-2024-3094");
  assert.equal(r.cvssScore, 10);
  assert.equal(r.severity, "critical");
  assert.equal(r.cvssVersion, "3.1");
  assert.deepEqual(r.cwe, ["CWE-506"]);
  assert.equal(r.affected?.[0]?.product, "xz");
  assert.match(r.affected?.[0]?.versions ?? "", /5\.6\.0/);
  assert.equal(r.url, "https://nvd.nist.gov/vuln/detail/CVE-2024-3094");
  assert.equal(r.source, "nvd");
  assert.equal(parseNvdCve({ cve: { id: "not-a-cve" } }), null);
  assert.equal(parseNvdCve(undefined as never), null);
});

const osvLodash = {
  id: "GHSA-jf85-cpcp-j695",
  aliases: ["CVE-2019-10744"],
  summary: "Prototype Pollution in lodash",
  published: "2019-07-10T19:45:23Z",
  severity: [{ type: "CVSS_V3", score: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:H/A:H" }],
  database_specific: { severity: "CRITICAL", cwe_ids: ["CWE-1321"] },
  affected: [
    {
      package: { ecosystem: "npm", name: "lodash" },
      ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "4.17.12" }] }],
    },
  ],
  references: [{ url: "https://github.com/lodash/lodash/pull/4336" }],
};

test("parseOsvVuln maps GHSA to CVE id with fixed version and computed score", () => {
  const r = parseOsvVuln(osvLodash)!;
  assert.equal(r.id, "CVE-2019-10744");
  assert.ok(r.aliases?.includes("GHSA-jf85-cpcp-j695"));
  assert.equal(r.severity, "critical");
  assert.equal(r.cvssScore, 9.1);
  assert.equal(r.affected?.[0]?.product, "lodash");
  assert.equal(r.affected?.[0]?.ecosystem, "npm");
  assert.equal(r.affected?.[0]?.fixed, "4.17.12");
  assert.equal(r.source, "osv");
});

test("mergeCveRecords combines NVD score with OSV fixed versions", () => {
  const nvd: CveRecord = {
    id: "CVE-2019-10744",
    summary: "Versions of lodash lower than 4.17.12 are vulnerable to Prototype Pollution.",
    cvssScore: 9.1,
    severity: "critical",
    cvssVersion: "3.1",
    references: ["https://nvd.example/a"],
    url: "https://nvd.nist.gov/vuln/detail/CVE-2019-10744",
    source: "nvd",
  };
  const osv = parseOsvVuln(osvLodash)!;
  const merged = mergeCveRecords([osv, nvd]);
  assert.equal(merged.length, 1);
  const m = merged[0]!;
  assert.equal(m.cvssScore, 9.1);
  assert.equal(m.affected?.[0]?.fixed, "4.17.12");
  assert.ok(m.aliases?.includes("GHSA-jf85-cpcp-j695"));
  assert.ok(m.references.length >= 2);
});

test("sortCveRecords pins queried ids, then severity", () => {
  const mk = (id: string, s: number): CveRecord => ({ id, summary: "", cvssScore: s, severity: severityFromScore(s), references: [], url: "", source: "nvd" });
  const out = sortCveRecords([mk("CVE-2020-0001", 9.8), mk("CVE-2020-0002", 5), mk("CVE-2020-0003", 7)], ["CVE-2020-0002"]);
  assert.deepEqual(out.map((r) => r.id), ["CVE-2020-0002", "CVE-2020-0001", "CVE-2020-0003"]);
});

test("resolveCategory: aliases and CVE-id auto-detect route to security", () => {
  assert.equal(resolveCategory({ query: "openssl", category: "cve" } as never), "security");
  assert.equal(resolveCategory({ query: "openssl", category: "vulnerabilities" } as never), "security");
  assert.equal(resolveCategory({ query: "what is CVE-2024-3094" } as never), "security");
  assert.equal(resolveCategory({ query: "GHSA-jf85-cpcp-j695" } as never), "security");
  assert.equal(resolveCategory({ query: "best pizza" } as never), "general");
});

test("toDemoCards renders cve cards with score badge and fixed version", () => {
  const { cards, summary } = toDemoCards("security", {
    success: true,
    data: [],
    cves: [
      { ...parseOsvVuln(osvLodash)!, url: "https://nvd.nist.gov/vuln/detail/CVE-2019-10744" },
      parseNvdCve(nvdXz)!,
    ],
  } as never);
  assert.equal(cards.length, 2);
  assert.equal(cards[0]!.kind, "cve");
  assert.equal(cards[0]!.badge, "9.1 Critical");
  assert.ok(cards[0]!.meta?.some((m) => m === "Fixed in 4.17.12"));
  assert.equal(cards[1]!.badge, "10.0 Critical");
  assert.match(summary, /2 CVEs found, 2 critical/);
});
