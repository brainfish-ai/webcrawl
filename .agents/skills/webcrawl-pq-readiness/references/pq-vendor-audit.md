# Post-Quantum Vendor Audit Workflow

This workflow checks whether a site and its third-party vendors support post-quantum key exchange (X25519MLKEM768).

Based on the example at: `examples/pq-vendor-audit/`

## Requirements

- OpenSSL 3.5+ (check with `openssl version`)
- webcrawl CLI (`npx webcrawl`)
- jq for JSON parsing
- curl for HTTP requests

## Step 1: Check Primary Domain

```bash
# Probe TLS endpoint
openssl s_client -connect example.com:443 \
  -groups X25519MLKEM768:X25519 \
  -tls1_3 -brief 2>&1 | tee primary-tls.txt

# Check for PQ support
if grep -q "X25519MLKEM768" primary-tls.txt; then
  echo "✓ example.com is PQ-ready"
else
  echo "⚠️ example.com uses classical X25519 only"
fi
```

## Step 2: Find PQC Statement

```bash
# Search for public statement
npx webcrawl search "example.com post-quantum cryptography announcement" -n 5

# Scrape the statement page (if found)
npx webcrawl scrape https://example.com/blog/pq-announcement > statement.md

# Extract key facts:
# - Commitment to PQ migration? (yes/no)
# - Timeline or target date? (Q1 2027, etc)
# - Current implementation status? (production, beta, development)
```

## Step 3: Discover Vendors

Extract all external hosts from the site:

```bash
# Map the site
npx webcrawl map https://example.com -n 50 > site-urls.json

# Scrape homepage and key pages
npx webcrawl scrape https://example.com --format json > homepage.json
npx webcrawl scrape https://example.com/app --format json > app.json

# Extract all external domains
cat homepage.json app.json | \
  jq -r '.links[]?.url' | \
  grep -Eo 'https?://[^/]+' | \
  grep -v 'example.com' | \
  sort | uniq > vendors.txt
```

## Step 4: Probe Each Vendor

```bash
while read vendor; do
  echo "Checking $vendor..."
  
  # Extract hostname (remove https://)
  host=$(echo $vendor | sed 's|https\?://||')
  
  # Probe TLS
  openssl s_client -connect $host:443 \
    -groups X25519MLKEM768:X25519 \
    -tls1_3 -brief 2>&1 2>/dev/null | \
    tee "tls-$host.txt"
  
  # Check result
  if grep -q "X25519MLKEM768" "tls-$host.txt"; then
    echo "✓ $host is PQ-ready"
    echo "$host,pq-ready" >> vendor-results.csv
  elif grep -q "X25519" "tls-$host.txt"; then
    echo "⚠️ $host uses classical X25519 only"
    echo "$host,classical" >> vendor-results.csv
  else
    echo "✗ $host TLS check failed"
    echo "$host,failed" >> vendor-results.csv
  fi
  
  sleep 1  # Be polite
done < vendors.txt
```

## Step 5: Search for Vendor Statements

```bash
while read vendor; do
  # Search for PQC statement
  npx webcrawl search "$vendor post-quantum cryptography" -n 3 | \
    tee "search-$vendor.txt"
  
  sleep 2  # Be polite
done < vendors.txt
```

## Step 6: Grade Each Vendor

For each vendor, calculate a score (0-100):

```python
def grade_vendor(vendor):
    score = 0
    
    # TLS Support (50 points)
    if tls_result == "X25519MLKEM768":
        score += 50
    elif tls_result == "X25519":
        score += 25
    
    # Public Statement (30 points)
    if statement_has_timeline:
        score += 30
    elif statement_has_commitment:
        score += 20
    elif statement_acknowledges_pq:
        score += 10
    
    # Implementation Status (20 points)
    if status == "production":
        score += 20
    elif status == "beta":
        score += 15
    elif status == "development":
        score += 10
    elif status == "research":
        score += 5
    
    return score
```

## Step 7: Generate Report

Compile all findings into a Markdown report:

```markdown
# Post-Quantum Readiness Report
Site: example.com
Vendors Checked: 12
Report Date: 2026-12-11

## Summary
- PQ-Ready (score 70+): 3 vendors
- Partial (score 40-69): 5 vendors
- Not Ready (score <40): 4 vendors

## Primary Domain
**example.com** - 80/100 ✓ PQ-Ready

TLS: X25519MLKEM768 (50/50)
Statement: https://example.com/blog/pq-announcement (20/30)
Status: In development, Q2 2027 target (10/20)

## Vendors

### PQ-Ready (70+)

**cdn-vendor.com** - 85/100
TLS: X25519MLKEM768 (50/50)
Statement: https://cdn-vendor.com/security/pq (25/30)
Status: Production (20/20)

### Partial (40-69)

**analytics-vendor.com** - 45/100
TLS: X25519 only (25/50)
Statement: https://analytics-vendor.com/blog/pq-roadmap (20/30)
Status: Unknown (0/20)

### Not Ready (<40)

**ad-vendor.com** - 25/100
TLS: X25519 only (25/50)
Statement: None found (0/30)
Status: Unknown (0/20)
```

## Automation Script

For regular monitoring, save this as `check-pq-readiness.sh`:

```bash
#!/bin/bash
set -euo pipefail

DOMAIN=$1
OUTPUT_DIR="pq-audit-$(date +%Y%m%d)"

mkdir -p "$OUTPUT_DIR"

# Check primary domain
echo "Checking primary domain: $DOMAIN"
openssl s_client -connect "$DOMAIN:443" \
  -groups X25519MLKEM768:X25519 \
  -tls1_3 -brief 2>&1 | tee "$OUTPUT_DIR/primary-tls.txt"

# Find vendors
echo "Discovering vendors..."
npx webcrawl scrape "https://$DOMAIN" --format json | \
  jq -r '.links[]?.url' | \
  grep -Eo 'https?://[^/]+' | \
  grep -v "$DOMAIN" | \
  sort | uniq > "$OUTPUT_DIR/vendors.txt"

# Check each vendor
echo "Checking $(wc -l < "$OUTPUT_DIR/vendors.txt") vendors..."
while read vendor; do
  host=$(echo $vendor | sed 's|https\?://||')
  echo "  $host..."
  
  openssl s_client -connect "$host:443" \
    -groups X25519MLKEM768:X25519 \
    -tls1_3 -brief 2>&1 2>/dev/null | \
    grep -q "X25519MLKEM768" && \
    echo "$host,pq-ready" >> "$OUTPUT_DIR/results.csv" || \
    echo "$host,classical" >> "$OUTPUT_DIR/results.csv"
  
  sleep 1
done < "$OUTPUT_DIR/vendors.txt"

echo "✓ Audit complete. Results in $OUTPUT_DIR/"
```

Run with:
```bash
chmod +x check-pq-readiness.sh
./check-pq-readiness.sh example.com
```

## Resources

- NIST PQC Standards: https://csrc.nist.gov/projects/post-quantum-cryptography
- Cloudflare PQ Announcement: https://blog.cloudflare.com/pq-2024/
- Google PQ Rollout: https://security.googleblog.com/2024/08/post-quantum-cryptography-standards.html
- OpenSSL PQ Support: https://github.com/openssl/openssl/blob/master/CHANGES.md
