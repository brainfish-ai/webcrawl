# PQ vendor-readiness audit: evidence

> **Every row was checked against the live page and signed off by the reviewer named in it.** Quotes are copied from the cited page on the read date. Statements change; each handshake is one TLS 1.3 connection from one network location, to one host, on one day.

## Stripe (payments)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: match**. Published: Stripe's post (metadata date 3 Dec 2026) says it expects to support post-quantum key exchange for its customer-facing dashboard and API by 31 Dec 2026. Observed: api.stripe.com, dashboard.stripe.com, docs.stripe.com, support.stripe.com and stripe.com negotiated X25519; status.stripe.com negotiated X25519MLKEM768. This is consistent with the dated plan, since the date has not passed. Worth re-checking after 31 Dec 2026.

Cited statements:

- "Many of Stripe’s internal systems already use PQC, and we are working to expand PQC adoption across our services and partners." (https://stripe.com/blog/pqc; 2026-12-03, published (page metadata); read on 2026-12-10; protocol: general, not comparable to a port 443 probe)
- "Stripe expects to support post-quantum key exchange algorithms for compatible clients across our customer-facing dashboard and API by December 31, 2026." (https://stripe.com/blog/pqc; 2026-12-03, published (page metadata); read on 2026-12-10; protocol: tls; date given in the quote: December 31, 2026)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| stripe.com | seed | X25519 | 2026-12-10 |
| api.stripe.com | seed | X25519 | 2026-12-10 |
| docs.stripe.com | scraped-links | X25519 | 2026-12-10 |
| dashboard.stripe.com | scraped-links | X25519 | 2026-12-10 |
| status.stripe.com | scraped-links | X25519MLKEM768 | 2026-12-10 |
| support.stripe.com | scraped-links | X25519 | 2026-12-10 |

## GitHub (code hosting)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: unknown**. Published: a GitHub engineering post (metadata date 15 Sep 2025) about a hybrid post-quantum key exchange for SSH access (sntrup761x25519-sha512). SSH is not reachable by a port 443 handshake, so there is nothing to compare. No GitHub statement about HTTPS key exchange was found. Observed on 443: github.com and api.github.com negotiated X25519; docs.github.com, github.blog, developer.github.com and help.github.com negotiated X25519MLKEM768.

Cited statements:

- "To protect your traffic to GitHub when using SSH, we’re rolling out a hybrid post-quantum key exchange algorithm: sntrup761x25519-sha512 (also known by the older name sntrup761x25519-sha512@openssh.com)." (https://blog.github.com/engineering/platform-security/post-quantum-security-for-ssh-access-on-github/; 2025-09-15, published (page metadata); read on 2026-12-10; protocol: ssh, not comparable to a port 443 probe)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| github.com | seed | X25519 | 2026-12-10 |
| api.github.com | seed | X25519 | 2026-12-10 |
| docs.github.com | seed | X25519MLKEM768 | 2026-12-10 |
| github.blog | scraped-links | X25519MLKEM768 | 2026-12-10 |
| developer.github.com | scraped-links | X25519MLKEM768 | 2026-12-10 |
| help.github.com | map | X25519MLKEM768 | 2026-12-10 |

## Slack (team chat)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: unknown**. Published: not found. Our search did not return a post-quantum statement on Slack's own domains. Salesforce, Slack's parent company, publishes a 'Salesforce Post-Quantum Cryptography' document, but its list of covered services does not include Slack, so we do not cite it for Slack. Observed: slack.com and api.slack.com negotiated X25519.

Cited statements: none selected.

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| slack.com | seed | X25519 | 2026-12-10 |
| api.slack.com | seed | X25519 | 2026-12-10 |

## Okta (identity)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: unknown**. Published: Okta's response to the 2 Dec joint statement (date shown 3 Dec 2026) describes an accelerated roadmap and a Cryptography Taskforce, with no dates and no statement about TLS key exchange. Observed: all 6 probed hosts (okta.com and auth0.com families) negotiated X25519MLKEM768.

Cited statements:

- "While the agencies assess that recent advances do not present an immediate and widespread threat to cryptography currently in use, we are rapidly advancing our own roadmap to accelerate the transition to post-quantum cryptography." (https://sec.okta.com/articles/2026/12/Oktas-response-to-the-2-December-joint-statement-on-post-quantum-cryptography/; 2026-12-03, date shown on page; read on 2026-12-10; protocol: general, not comparable to a port 443 probe)
- "Our Cryptography Taskforce is accelerating work already underway, building on our ongoing infrastructure hardening to speed our transition to post-quantum standards. This will ensure Okta can adapt to new advancements quickly and continue to help our customers evolve their environments to be secure." (https://sec.okta.com/articles/2026/12/Oktas-response-to-the-2-December-joint-statement-on-post-quantum-cryptography/; 2026-12-03, date shown on page; read on 2026-12-10; protocol: general, not comparable to a port 443 probe)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| www.okta.com | seed | X25519MLKEM768 | 2026-12-10 |
| developer.okta.com | seed | X25519MLKEM768 | 2026-12-10 |
| auth0.com | seed | X25519MLKEM768 | 2026-12-10 |
| okta.com | scraped-links | X25519MLKEM768 | 2026-12-10 |
| www.auth0.com | scraped-links | X25519MLKEM768 | 2026-12-10 |
| developer.auth0.com | scraped-links | X25519MLKEM768 | 2026-12-10 |

## Twilio (communications API)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: unknown**. Published: the Twilio trust center lists a 'Twilio & Post-Quantum Cryptography Whitepaper'. We have not cited its contents. Observed: www.twilio.com, api.twilio.com and help.twilio.com negotiated X25519MLKEM768; the connection to twilio.com was reset on our one attempt.

Cited statements:

- "Twilio & Post-Quantum Cryptography Whitepaper" (https://security.twilio.com/; no publication date found; read on 2026-12-10; protocol: general, not comparable to a port 443 probe)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| www.twilio.com | seed | X25519MLKEM768 | 2026-12-10 |
| api.twilio.com | seed | X25519MLKEM768 | 2026-12-10 |
| twilio.com | scraped-links | ECONNRESET | 2026-12-10 |
| help.twilio.com | scraped-links | X25519MLKEM768 | 2026-12-10 |

## Datadog (observability)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: match**. Published: Datadog's trust page says many customer-facing endpoints already use hybrid post-quantum key exchange when the client supports it, and that certificates still use classical algorithms. The page shows no date; we read it on 10 Dec 2026. Observed: all 5 probed hosts negotiated X25519MLKEM768.

Cited statements:

- "...ent to date, we have not identified an immediate risk to the Datadog platform based on the research disclosed so far. Many of our customer-facing endpoints already use hybrid post-quantum key exchange when the connecting client supports it. Hybrid key exchange combines a post-quantum algorithm with a classical one, so traffic stays protected unless both are broken. Certificates that authenticate our endpoints still use classical algorithms today." (https://trust.datadoghq.com/; no publication date found; read on 2026-12-10; protocol: tls)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| www.datadoghq.com | seed | X25519MLKEM768 | 2026-12-10 |
| docs.datadoghq.com | seed | X25519MLKEM768 | 2026-12-10 |
| api.datadoghq.com | seed | X25519MLKEM768 | 2026-12-10 |
| datadoghq.com | scraped-links | X25519MLKEM768 | 2026-12-10 |
| trust.datadoghq.com | scraped-links | X25519MLKEM768 | 2026-12-10 |

## Atlassian (collaboration)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: match**. Published: Atlassian's trust center (announcement dated Dec 7, 2026, 21:00 UTC) says Commercial Cloud and Government Cloud have preferred hybrid post-quantum key exchange for connections from current browsers and clients, and that a fuller roadmap will follow. Observed: all 4 probed hosts negotiated X25519MLKEM768.

Cited statements:

- "Customer data at rest is encrypted with AES-256, which quantum computing does not meaningfully weaken. Atlassian Commercial Cloud and Atlassian Government Cloud have preferred hybrid post-quantum key exchange for connections from current browsers and clients. That key exchange uses ML-KEM, the NIST FIPS 203 standard, and it protects data in transit against “harvest now, decrypt later” attacks." (https://customertrust.atlassian.com/; 2026-12-07, date shown on page; read on 2026-12-10; protocol: tls)
- "Atlassian is considering how we will accelerate our plan and roadmap to extend post-quantum protection across the rest of our systems, including internal service traffic, signing keys and certificates. We will update this statement with our roadmap when we finalize further details. In the meantime, customers can contact their Atlassian account team with any questions." (https://customertrust.atlassian.com/; 2026-12-07, date shown on page; read on 2026-12-10; protocol: signatures, not comparable to a port 443 probe)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| www.atlassian.com | seed | X25519MLKEM768 | 2026-12-10 |
| api.atlassian.com | seed | X25519MLKEM768 | 2026-12-10 |
| support.atlassian.com | seed | X25519MLKEM768 | 2026-12-10 |
| status.atlassian.com | scraped-links | X25519MLKEM768 | 2026-12-10 |

## HubSpot (CRM)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: unknown**. Published: no post-quantum statement was found on hubspot.com or hubapi.com by our search, and a person should check HubSpot's trust and security pages by hand. Observed: all 5 probed hosts (including api.hubapi.com) negotiated X25519MLKEM768.

Cited statements: none selected.

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| www.hubspot.com | seed | X25519MLKEM768 | 2026-12-10 |
| api.hubapi.com | seed | X25519MLKEM768 | 2026-12-10 |
| developers.hubspot.com | seed | X25519MLKEM768 | 2026-12-10 |
| app.hubspot.com | scraped-links | X25519MLKEM768 | 2026-12-10 |
| help.hubspot.com | scraped-links | X25519MLKEM768 | 2026-12-10 |

## Vercel (hosting)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: match**. Published: a changelog entry (metadata date 7 Nov 2025) and a blog post (metadata date 3 Dec 2026) say hybrid post-quantum TLS is enabled by default, with X25519MLKEM768 named. Observed: vercel.com and api.vercel.com negotiated X25519MLKEM768.

Cited statements:

- "Connections to all Vercel deployments now support a new encryption algorithm during TLS handshakes, which protects against future quantum threats." (https://vercel.com/changelog/post-quantum-crypto; 2025-11-07, published (page metadata); read on 2026-12-10; protocol: tls)
- "Vercel already prefers TLS 1.3 (the latest standard), requires TLS 1.2+, and has enabled X25519MLKEM768 by default since November 7, 2025." (https://vercel.com/blog/vercels-response-to-the-nsa-guidance-on-post-quantum-cryptography; 2026-12-03, published (page metadata); read on 2026-12-10; protocol: tls)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| vercel.com | seed | X25519MLKEM768 | 2026-12-10 |
| api.vercel.com | seed | X25519MLKEM768 | 2026-12-10 |

## Supabase (database / BaaS)

**Status: Signed off by Webcrawl team on 2026-12-10 17:50 AEDT (06:50 UTC)**

**Verdict: match**. Published: Supabase's blog post (metadata date 4 Dec 2026) says project APIs negotiate X25519MLKEM768 by default, and that direct Postgres, poolers, CLI login and auth tokens are being evaluated (no dates). Observed: supabase.com, api.supabase.com, status.supabase.com and one project API host negotiated X25519MLKEM768. Postgres on port 5432 is outside what we probe.

Cited statements:

- "Project APIs (Data API, Auth, Storage, Edge Functions, Realtime) | TLS 1.2 and 1.3. compatible clients negotiate a hybrid post-quantum key exchange (X25519MLKEM768) over TLS 1.3 by default; other clients fall back to classical key exchange. | Measure client compatibility before changing anything, and extend coverage to any endpoint not yet covered. | Keep browsers, runtimes, and client libraries current. |" (https://supabase.com/blog/post-quantum-cryptography-and-your-supabase-project; 2026-12-04, published (page metadata); read on 2026-12-10; protocol: tls)
- "Direct Postgres connections | TLS available; optional unless you enforce it. | Evaluating hybrid key exchange for this path. | Test clients, then turn on SSL enforcement with sslmode=verify-full. |" (https://supabase.com/blog/post-quantum-cryptography-and-your-supabase-project; 2026-12-04, published (page metadata); read on 2026-12-10; protocol: other-protocol, not comparable to a port 443 probe)

| Host | How found | Negotiated on port 443 | Probed |
|---|---|---|---|
| supabase.com | seed | X25519MLKEM768 | 2026-12-10 |
| api.supabase.com | seed | X25519MLKEM768 | 2026-12-10 |
| <our-project-ref>.supabase.co | extra | X25519MLKEM768 | 2026-12-10 |
| status.supabase.com | scraped-links | X25519MLKEM768 | 2026-12-10 |

