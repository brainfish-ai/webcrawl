# SEO Audit Checklist

This is the full checklist used by webcrawl-seo-audit. Each item includes the check, priority score (1-10), and recommended fix.

## Critical Issues (Priority 9-10)

### Title Tags
- [ ] Every page has a unique title tag
- [ ] No duplicate titles across pages
- [ ] Titles are 50-60 characters (mobile-friendly)
- [ ] Title includes target keyword near the beginning
- [ ] Homepage title includes brand name

### Meta Descriptions
- [ ] Every page has a unique meta description
- [ ] No duplicate descriptions across pages
- [ ] Descriptions are 150-160 characters
- [ ] Description includes target keyword and call-to-action

### Broken Links & Redirects
- [ ] No 404 errors on internal links
- [ ] No 5xx server errors
- [ ] No redirect chains (3+ hops)
- [ ] Redirect chains resolved to direct 301s
- [ ] External links are working (or removed)

### Heading Structure
- [ ] Every page has exactly one h1
- [ ] h1 includes target keyword
- [ ] Heading hierarchy is logical (h2 after h1, h3 after h2, etc)
- [ ] Headings describe section content clearly

### Indexability
- [ ] Important pages are not blocked by robots.txt
- [ ] No "noindex" tags on pages that should be indexed
- [ ] Sitemap.xml exists and is linked in robots.txt
- [ ] Sitemap includes all important pages
- [ ] Pages return 200 status codes (not 301/302)

## Important Issues (Priority 6-8)

### Canonical Tags
- [ ] Every page has a canonical tag
- [ ] Canonical points to the preferred version
- [ ] No self-referential canonical chains
- [ ] HTTPS canonical for all pages (not HTTP)

### Structured Data
- [ ] Homepage has Organization schema
- [ ] Product pages have Product schema (name, price, availability)
- [ ] Article pages have Article schema (headline, datePublished, author)
- [ ] Local business pages have LocalBusiness schema
- [ ] Structured data validates (schema.org validator)

### Content Quality
- [ ] Substantive pages have at least 300 words
- [ ] No duplicate content across pages
- [ ] Content is unique (not scraped from competitors)
- [ ] Product descriptions are detailed and helpful
- [ ] Blog posts answer user questions thoroughly

### Internal Linking
- [ ] Important pages receive internal links from homepage
- [ ] Related content is cross-linked
- [ ] Anchor text is descriptive (not "click here")
- [ ] No orphan pages (pages with zero internal links)

## Optimization Opportunities (Priority 3-5)

### Social Sharing
- [ ] OpenGraph tags present (og:title, og:description, og:image)
- [ ] Twitter Card tags present
- [ ] og:image is at least 1200x630px
- [ ] og:description is compelling

### Images
- [ ] All images have alt text
- [ ] Alt text describes the image content
- [ ] File names are descriptive (not IMG_1234.jpg)
- [ ] Images are optimized for web (compressed)

### Mobile & Performance
- [ ] Site is mobile-responsive
- [ ] Font size is readable on mobile (16px+ body text)
- [ ] Tap targets are at least 48x48px
- [ ] No horizontal scrolling on mobile

### Content Freshness
- [ ] Blog posts have visible publish dates
- [ ] Old content is updated or archived
- [ ] Homepage mentions current year
- [ ] Product/service pages reflect latest offerings

## Scoring

Each issue is weighted by priority and pages affected:

```
Issue Score = Priority * log(Pages Affected + 1)
```

Total audit score (0-100):

```
Audit Score = 100 - (Sum of Issue Scores / Max Possible Score * 100)
```

Sites scoring:
- 90-100: Excellent SEO health
- 75-89: Good, minor issues to fix
- 60-74: Fair, important fixes needed
- Below 60: Critical issues requiring immediate attention

## Common Patterns

### E-commerce sites
Focus on Product schema, unique descriptions, faceted navigation canonicals, and image optimization.

### Blogs
Focus on Article schema, internal linking between related posts, and content freshness signals.

### Local businesses
Focus on LocalBusiness schema, NAP consistency (name, address, phone), and location pages.

### SaaS products
Focus on clear value propositions in titles/descriptions, feature comparison pages, and integration/API docs indexability.
