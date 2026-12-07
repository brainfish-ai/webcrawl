#!/usr/bin/env node
import { main } from "./cli.js";

/** Suggest Node 24 when OpenSSL is below 3.5. stderr only; never throws. */
function maybeNoticePostQuantumTls(): void {
  try {
    const raw = process.versions.openssl;
    if (!raw) return;
    const match = /^(\d+)\.(\d+)/.exec(raw);
    if (!match) return;
    const major = Number(match[1]);
    const minor = Number(match[2]);
    if (major > 3 || (major === 3 && minor >= 5)) return;
    process.stderr.write(
      "webcrawl: We recommend Node 24 LTS for post-quantum TLS (OpenSSL 3.5+).\n"
    );
  } catch {
    // ignore
  }
}

maybeNoticePostQuantumTls();

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) {chunks.push(c as Buffer);}
  return Buffer.concat(chunks).toString("utf8");
}

const code = await main(
  process.argv.slice(2),
  {
    out: (s) => process.stdout.write(s),
    err: (s) => process.stderr.write(s),
    readStdin,
    isTTY: Boolean(process.stdin.isTTY),
  },
  {}
);
process.exitCode = code;
