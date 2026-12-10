# PQ vendor-readiness audit

A [Webcrawl](https://webcrawl.app) example for the vendor-inventory step that follows the NSA's 2 Dec 2026 advisory on moving to post-quantum cryptography (PQC). For each vendor on a list, we collect what the vendor publicly says about PQC, with the quote, the source link and a date for every statement, and we record what each customer-facing host negotiates in one TLS handshake. The output is an evidence pack that a person reviews and signs off, not a score.

It uses three Webcrawl endpoints and nothing else from Webcrawl:

| Step | Endpoint | What it does here |
|------|----------|-------------------|
| Discover | `POST /v1/map` | Lists a vendor's pages and the hosts those pages reference |
| Find | `POST /v1/search` | Searches the vendor's own domains (and a parent company's, labelled as such) for PQC pages |
| Read | `POST /v1/scrape` | Reads each page as Markdown so statements can be quoted with their URL |

Then one TLS 1.3 handshake per customer-facing host on port 443 shows the key exchange group the host negotiated, for example `X25519MLKEM768` (hybrid) or `X25519` (classical).

## What it produces

For every vendor:

- Cited statements: the quote, the page URL, the best date we could find for it, and the date we read it.
- Whether a statement is about TLS (comparable to a port 443 handshake) or about something else, such as SSH, Postgres or signatures (listed, but marked not comparable).
- Hosts found, how each was found, and the negotiated group.
- A draft verdict: `match`, `mismatch` or `unknown`. `unknown` is the default.
- A list of reasons a person has to look at the vendor before anything is published.

### Sample output

From the 10 Dec 2026 run in [`sample-output/`](sample-output), after review and sign-off:

| Vendor | Published statements read | Hosts probed, hybrid | Verdict |
|---|---|---|---|
| Stripe | 2 cited | 1 of 6 | match |
| GitHub | 1 cited | 4 of 6 | unknown |
| Slack | none cited | 0 of 2 | unknown |
| Okta | 2 cited | 6 of 6 | unknown |
| Twilio | 1 cited | 3 of 3 | unknown |
| Datadog | 1 cited | 5 of 5 | match |
| Atlassian | 2 cited | 4 of 4 | match |
| HubSpot | none found | 5 of 5 | unknown |
| Vercel | 2 cited | 2 of 2 | match |
| Supabase | 2 cited | 4 of 4 | match |

`match` means a published statement and the observation agree for the hosts probed. `unknown` means there is nothing comparable: no statement found, or a statement about another protocol or a general intent. A sample entry from `sample-output/evidence.md`:

```
## Atlassian (collaboration)

Verdict: match. Published: Atlassian's trust center (announcement dated Dec 7, 2026, 21:00 UTC) says Commercial Cloud
and Government Cloud have preferred hybrid post-quantum key exchange for connections from current
browsers and clients ... Observed: all 4 probed hosts negotiated X25519MLKEM768.

- "... Atlassian Commercial Cloud and Atlassian Government Cloud have preferred hybrid post-quantum key
  exchange for connections from current browsers and clients. ..." (https://customertrust.atlassian.com/;
  2026-12-07, date shown on page; read on 2026-12-10; protocol: tls)
```

## The review step

Every run is stamped `DRAFT: NEEDS HUMAN REVIEW`. The script never publishes a verdict on its own.

1. `node scripts/audit.mjs` writes `output/results.json` and `output/review.template.json`. Each vendor lists the reasons it needs a person, and the candidate statements with ids.
2. A person opens each cited page, checks that the quote is the vendor speaking (not a forum post or a customer-side configuration page), checks the scope (does the statement cover the hosts we probed?), picks the statements to cite, and writes a neutral note. They save this as `output/review.json`.
3. They set `humanSignoff` to `true` with their name and the date, one vendor at a time.
4. `node scripts/report.mjs` merges the review into `output/evidence.md` and `output/table.md`. Rows without a sign-off stay stamped as drafts. `node scripts/report.mjs --strict` exits with an error unless every vendor is signed off, so a publishing job can refuse a draft.

`sample-output/review.json` shows the format: every row in the sample was checked against the live page on 10 Dec 2026 and signed off.

## Setup

Prerequisites:

- Node.js 22.20 or later (24.5 or later also works). These versions offer the hybrid `X25519MLKEM768` group by default and report the negotiated group, so there are no dependencies to install.
- A Webcrawl API key from [webcrawl.app](https://webcrawl.app)

```bash
cd examples/pq-vendor-audit
cp .env.example .env        # then put your key in .env

node --env-file=.env scripts/audit.mjs      # all vendors in vendors.json (or export WEBCRAWL_API_KEY in your shell)
node scripts/audit.mjs --only Stripe,Okta   # a subset
cp output/review.template.json output/review.json   # then edit it
node scripts/report.mjs
```

Options for `scripts/audit.mjs`:

| Flag | Meaning |
|------|---------|
| `--vendors file.json` | Use another vendor list (same shape as `vendors.json`) |
| `--only A,B` | Only these vendor names |
| `--extra-host Vendor=host` | Probe one more host for a vendor, for example your own project host |
| `--refresh` | Ignore cached API responses |
| `--reprobe` | Ignore cached handshake results (otherwise reused for 24 hours) |
| `--no-probe` | Skip handshakes |
| `--no-dating` | Skip the date lookup |
| `--out dir` | Output folder (default `output`) |

`vendors.json` entries:

```json
{ "name": "Slack", "category": "team chat",
  "domains": ["slack.com", "slack.engineering"],
  "parentDomains": ["salesforce.com"], "parentName": "Salesforce",
  "seeds": ["slack.com", "api.slack.com"] }
```

`domains` limit where we search and which discovered hosts we will probe. `parentDomains` add a parent company's pages, and every statement from them is labelled as coming from the parent. `seeds` are hosts we always probe.

## How it works

### Finding statements

1. `map` the vendor's main site with subdomains included, which gives us page URLs and hosts.
2. Run three `search` queries limited to the vendor's domains: post-quantum cryptography, `ML-KEM X25519MLKEM768 hybrid key exchange TLS`, and a quantum security roadmap.
3. Read up to 5 pages: results whose snippet mentions a PQC term first, then mapped URLs with a PQC term in the path. Sign-in pages, community forums, issue trackers, repository pages and customer-side configuration rule docs are skipped.
4. Pull out sentences that contain a PQC term. Each one is labelled `planned`, `supported`, `mixed` or `mention`, and by protocol: `tls`, `ssh`, `signatures`, `other-protocol` or `general`. Only `tls` statements are compared with a handshake.

### Dating a statement

For each page that carries statements, we pick the best date available, in this order:

1. A published date in the page metadata (meta tags or JSON-LD)
2. A date shown in the page text, near the top or next to "Published" or "Updated"
3. A modified date in the metadata, ignored if it is within a day and a half of the read (a dynamic page)
4. The sitemap `lastmod` for the URL
5. The HTTP `Last-Modified` header, with the same dynamic-page check
6. Otherwise `read on <date>`: no publication date was found, and we show the day we read the page

This needs one request for each page that has statements, plus `robots.txt` and at most a few sitemap files when no date is on the page. Requests are sequential and use a descriptive User-Agent.

### The handshake

For each host (seeds, extra hosts, and discovered hosts under the vendor's domains, capped per vendor) we resolve the name, refuse non-public addresses, connect to the resolved public IP on port 443 only, and complete a single TLS 1.3 handshake. Hosts are probed one at a time, 1.5 seconds apart. There is no scanning of other ports, and this folder deliberately has no tool that probes arbitrary hosts.

To reproduce one result by hand with OpenSSL 3.5 or later:

```bash
echo | openssl s_client -groups X25519MLKEM768 -connect webcrawl.app:443 2>/dev/null | grep "Negotiated TLS1.3 group"
```

This prints `Negotiated TLS1.3 group: X25519MLKEM768` when the host accepts the hybrid group. A host that does not offer it fails the handshake, because this command offers only that group.

### Draft verdicts

- `match`: a TLS statement says the vendor supports hybrid key exchange and probed hosts negotiated a hybrid group, or the vendor published only a plan (with a date still ahead, or undated) and the observation does not contradict it.
- `mismatch`: a TLS statement says it is supported and no probed host negotiated a hybrid group, a statement names a host that negotiated a classical group, or a published date has passed with classical hosts.
- `unknown`: everything else, including no statement found, statements about another protocol, and general intent.

These are starting points. The review step exists because a statement may not cover the hosts we probed.

## Cost

Webcrawl credits per vendor in our 10 Dec 2026 run ranged from 5 to 11, and the full list of 10 vendors cost 76 credits (1 `map`, 3 `search` and up to 5 `scrape` calls per vendor). Responses are cached in `cache/`, so re-running without `--refresh` costs no credits.

## Reading the results fairly

- A handshake shows one client talking to one host, from one network location, at one moment. A classical result on one host does not describe a vendor's other hosts or products.
- Many hosts sit behind a CDN, so the handshake describes the edge that answered, not the origin.
- Statements change, sometimes daily. Every quote carries its read date. Re-run before you cite it.
- "Not found" means our search did not return a page. It does not mean no statement exists. Check the vendor's trust center.
- We do not rank vendors, score them or describe any product as safe or unsafe.

## Project layout

```
scripts/
├── audit.mjs                 # map, search, scrape, extract, date, probe, draft verdict
└── report.mjs                # merge the human review, write evidence.md and table.md

lib/
├── webcrawl.mjs              # API client with an on-disk cache and a credit tally
├── claims.mjs                # statement extraction, protocol labels, skip rules
├── dating.mjs                # best-effort date for each page
├── probe.mjs                 # one TLS handshake per host
└── verdict.mjs               # draft verdict and the reasons a person must review

sample-output/                # the 10 Dec 2026 run, reviewed and signed off (verification.json has the live quote checks)
vendors.json                  # the 10 vendors in the sample
```

## Scripts

```bash
npm run check          # syntax check
npm run audit
npm run report
npm run report:strict  # exits 2 unless every vendor is signed off
```

## Disclaimer

This is a research aid for reading public statements. It is not a security assessment, a certification or legal advice. Quotes belong to their publishers. If you publish results about named vendors, date every quote, link every source, give each vendor a way to ask for a correction, and have a person check each row first.

## License

MIT, see the repository LICENSE.
