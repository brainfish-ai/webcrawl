# Site Compliance Checklist

This is the full checklist used by webcrawl-site-compliance to check public security and privacy signals.

**Important:** This checklist reports public signals only. It does NOT verify legal compliance with GDPR, CCPA, PCI-DSS, or other regulations. Consult privacy and security counsel for legal compliance.

## 1. Transport Security (HTTPS/TLS)

### HTTPS Redirect
**Check:** Does HTTP redirect to HTTPS?

```bash
curl -sI http://example.com
```

**Expected:**
```
HTTP/1.1 301 Moved Permanently
Location: https://example.com/
```

**Signals:**
- ✓ Redirects with 301 (Moved Permanently) or 308 (Permanent Redirect)
- ⚠️ Redirects with 302 (Found) or 307 (Temporary Redirect) - should be permanent
- ✗ No redirect (HTTP content served)

### TLS Version
**Check:** Which TLS versions are supported?

```bash
# TLS 1.3 (recommended)
curl -sI https://example.com --tlsv1.3

# TLS 1.2 (acceptable as fallback)
curl -sI https://example.com --tlsv1.2

# TLS 1.0/1.1 (deprecated, should fail)
curl -sI https://example.com --tlsv1.0
```

**Signals:**
- ✓ TLS 1.3 supported
- ✓ TLS 1.2 supported as fallback
- ✗ TLS 1.0 or 1.1 supported (deprecated since 2020)

### HSTS (HTTP Strict Transport Security)
**Check:** Is HSTS header present?

```bash
curl -sI https://example.com | grep -i "strict-transport-security"
```

**Expected:**
```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
```

**Signals:**
- ✓ max-age >= 31536000 (1 year minimum)
- ✓ includeSubDomains present
- ✓ preload present (optional, for HSTS preload list)
- ⚠️ max-age < 31536000
- ✗ Header missing

### Post-Quantum Key Exchange
**Check:** Does TLS negotiate PQ-hybrid key exchange?

Requires OpenSSL 3.5+:
```bash
openssl s_client -connect example.com:443 \
  -groups X25519MLKEM768:X25519 \
  -tls1_3 -brief 2>&1
```

**Expected (PQ-ready):**
```
...
group: X25519MLKEM768
...
```

**Signals:**
- ✓ X25519MLKEM768 negotiated (PQ-hybrid)
- ⚠️ X25519 only (classical, not PQ-resistant)
- ✗ Connection failed or TLS 1.2/older

---

## 2. Security Headers

Sources:
- OWASP Secure Headers Project: https://owasp.org/www-project-secure-headers/
- MDN Security Headers: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers#security

### Content-Security-Policy (CSP)
**Check:** Is CSP header present?

```bash
curl -sI https://example.com | grep -i "content-security-policy"
```

**Example:**
```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data:
```

**Signals:**
- ✓ CSP present with default-src or script-src
- ⚠️ unsafe-inline or unsafe-eval present (reduces protection)
- ✗ CSP missing

**Why it matters:** CSP prevents XSS attacks by controlling which scripts can execute.

### X-Content-Type-Options
**Check:** Is nosniff present?

```bash
curl -sI https://example.com | grep -i "x-content-type-options"
```

**Expected:**
```
X-Content-Type-Options: nosniff
```

**Signals:**
- ✓ nosniff present
- ✗ Header missing

**Why it matters:** Prevents browsers from MIME-sniffing content (XSS protection).

### Frame Protection
**Check:** Is clickjacking protection present?

Option 1 (modern): CSP frame-ancestors
```bash
curl -sI https://example.com | grep -i "content-security-policy" | grep "frame-ancestors"
```

**Expected:**
```
Content-Security-Policy: ... frame-ancestors 'self' ...
```

Option 2 (legacy): X-Frame-Options
```bash
curl -sI https://example.com | grep -i "x-frame-options"
```

**Expected:**
```
X-Frame-Options: DENY
```
or
```
X-Frame-Options: SAMEORIGIN
```

**Signals:**
- ✓ frame-ancestors 'self' in CSP (modern, preferred)
- ✓ X-Frame-Options: DENY or SAMEORIGIN (legacy, still valid)
- ⚠️ X-Frame-Options: ALLOW-FROM (deprecated)
- ✗ No frame protection

**Why it matters:** Prevents clickjacking attacks (embedding your site in a malicious iframe).

### Referrer-Policy
**Check:** Is Referrer-Policy header present?

```bash
curl -sI https://example.com | grep -i "referrer-policy"
```

**Expected:**
```
Referrer-Policy: strict-origin-when-cross-origin
```

**Signals:**
- ✓ strict-origin-when-cross-origin (recommended)
- ✓ no-referrer (most private)
- ✓ same-origin (good for internal sites)
- ⚠️ no-referrer-when-downgrade (default, less private)
- ✗ Header missing (browser default applies)

**Why it matters:** Controls how much referrer information is sent to third parties.

### Permissions-Policy
**Check:** Is Permissions-Policy header present?

```bash
curl -sI https://example.com | grep -i "permissions-policy"
```

**Example:**
```
Permissions-Policy: geolocation=(), camera=(), microphone=()
```

**Signals:**
- ✓ Present with restrictive settings for unused features
- ⚠️ Missing (optional but recommended)

**Why it matters:** Disables browser features (geolocation, camera, etc) that the site does not use.

---

## 3. security.txt (RFC 9116)

Source: https://www.rfc-editor.org/rfc/rfc9116.html

### File Location
**Check:** Is security.txt present at /.well-known/security.txt?

```bash
curl -s https://example.com/.well-known/security.txt
```

**Signals:**
- ✓ Returns 200 OK
- ⚠️ Returns 301/302 redirect (should be at canonical location)
- ✗ Returns 404 Not Found

### Content-Type
**Expected:**
```
Content-Type: text/plain; charset=utf-8
```

### Required Fields
**Check:** Are Contact and Expires present?

**Example file:**
```
Contact: mailto:security@example.com
Expires: 2027-12-31T23:59:59Z
Preferred-Languages: en
Canonical: https://example.com/.well-known/security.txt
```

**Signals:**
- ✓ Contact: present (email or URL)
- ✓ Expires: present and not expired (future date in ISO 8601 format)
- ⚠️ Expires: date in the past (file is expired)
- ✗ Contact or Expires missing

### Optional Fields
- Preferred-Languages: (e.g. en, de, fr)
- Canonical: (URL to this file)
- Encryption: (PGP key URL)
- Acknowledgments: (security hall of fame URL)
- Policy: (vulnerability disclosure policy URL)
- Hiring: (security jobs URL)

---

## 4. Privacy & Cookie Signals

**Important:** This section checks for the presence of policy pages and certain keywords. It does NOT verify legal compliance with GDPR, CCPA, or other regulations. Consult privacy counsel.

### Policy Pages
**Check:** Do privacy, cookie, and terms pages exist?

```bash
# Map the site to find policy pages
npx webcrawl map https://example.com -n 50 | \
  grep -Ei "(privacy|cookie|terms|legal)"
```

**Signals:**
- ✓ Privacy policy page exists
- ✓ Cookie policy page exists (or cookie section in privacy policy)
- ✓ Terms of service page exists
- ⚠️ Policy pages return 404 or are not linked from homepage
- ✗ No policy pages found

### Privacy Policy Content
**Check:** Does the privacy policy contain key elements?

```bash
# Scrape the privacy policy
npx webcrawl scrape https://example.com/privacy > privacy-policy.md

# Extract key facts
npx webcrawl extract https://example.com/privacy \
  --prompt "data protection officer or privacy contact, user data rights (access, deletion, portability), data collection purposes"
```

**Look for:**
- [ ] Contact or DPO (Data Protection Officer) email/form
- [ ] User data rights described:
  - Right to access data
  - Right to delete data
  - Right to data portability
- [ ] Data collection purposes listed (analytics, marketing, etc)
- [ ] Third-party data sharing disclosed
- [ ] Last updated date (within 2 years is recommended)

### Cookie Consent
**Check:** Is cookie consent text present in the server HTML?

```bash
curl -s https://example.com | grep -i "cookie"
```

**Signals:**
- ✓ Cookie consent text present in HTML
- ⚠️ No consent text found (might be JS-only, which we cannot verify)

**Note:** We cannot verify click-through cookie consent or actual cookie behavior without running JavaScript in a browser. This check only confirms server-rendered consent text.

---

## 5. Vendor Mode

For vendor lists, run all checks above on each vendor domain:

```bash
# Discover vendors from page resources
npx webcrawl scrape https://example.com --format json | \
  jq -r '.links[]?.url' | \
  grep -Eo 'https?://[^/]+' | \
  sort | uniq > vendors.txt

# Check each vendor
while read vendor; do
  echo "=== $vendor ==="
  
  # HTTPS redirect
  curl -sI http://$vendor | head -n 5
  
  # Security headers
  curl -sI https://$vendor | \
    grep -Ei "^(strict-transport-security|content-security-policy|x-content-type-options):"
  
  # security.txt
  curl -s https://$vendor/.well-known/security.txt | head -n 5
  
  sleep 1
done < vendors.txt
```

---

## Scoring (Optional)

Assign points to each check for an overall score:

| Category | Max Points |
|---|---|
| Transport Security | 25 |
| Security Headers | 25 |
| security.txt | 15 |
| Privacy Signals | 20 |
| Post-Quantum | 15 |
| **Total** | **100** |

Sites scoring:
- 90-100: Excellent security posture
- 75-89: Good, minor improvements recommended
- 60-74: Fair, important improvements needed
- Below 60: Critical issues requiring immediate attention

**Reminder:** This score reflects public signals only, not legal compliance or actual data handling practices.

---

## Resources

- OWASP Secure Headers: https://owasp.org/www-project-secure-headers/
- MDN Security Headers: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers#security
- RFC 9116 (security.txt): https://www.rfc-editor.org/rfc/rfc9116.html
- Mozilla Observatory: https://observatory.mozilla.org
- Security Headers checker: https://securityheaders.com
- SSL Labs Server Test: https://www.ssllabs.com/ssltest/
- NIST PQC Standards: https://csrc.nist.gov/projects/post-quantum-cryptography
