# AEO (Answer Engine Optimization) Checklist

This is the scoring rubric used by webcrawl-aeo-audit to grade pages for AI answer engine readability.

## Scoring Breakdown (0-100)

### 1. Clean Markdown Conversion (0-30 points)

AI tools need clean, semantic content without boilerplate. We score based on:

**Semantic Headings (10 points)**
- One h1 per page (the title)
- h2 for major sections
- h3 for subsections
- No heading skips (h4 after h2 without h3 between)
- Headings match section content

**No Boilerplate (10 points)**
- Navigation menus excluded from content
- Footer links excluded
- Sidebar widgets excluded
- Cookie banners excluded
- Login prompts excluded

**Formatting Preserved (10 points)**
- Tables render as Markdown tables
- Lists render as `- ` or `1. ` lists
- Code blocks have triple backticks and language tags
- Bold and italic formatting preserved
- Links have descriptive anchor text

### 2. Answer-First Content Structure (0-30 points)

AI crawlers prioritize the first few paragraphs. We score based on:

**Direct Answers in Paragraphs 1-3 (15 points)**
- Key facts appear in the first 150 words
- Questions are answered before background/history
- Definitions come before examples
- Summary or TL;DR at the top (bonus points)

**Question-Matching Headings (10 points)**
- Headings match common user questions
- Example: "How to reset your password" not "Password Management"
- Example: "What is AEO?" not "Introduction"
- Sections are scannable

**Logical Flow (5 points)**
- Overview → Details → Examples
- Problem → Solution
- What → Why → How
- Conclusion or next steps at the end

### 3. Structured Data for Citation (0-30 points)

Schema.org markup makes facts citation-ready. We score based on:

**Core Schema Types (20 points)**
- Article: headline, author, datePublished, dateModified
- Product: name, description, offers (price, availability)
- FAQPage: mainEntity with questions and acceptedAnswers
- HowTo: name, step-by-step instructions
- Organization: name, logo, sameAs (social links)

**Rich Data Quality (10 points)**
- Prices are current and include currency
- Dates are in ISO 8601 format
- Author names match bylines
- Images have alt text and proper dimensions
- Reviews/ratings are aggregate counts

### 4. llms.txt Manifest (0-10 points)

A documentation manifest helps AI tools discover your content.

**File Exists (5 points)**
- `/llms.txt` or `/llms-full.txt` returns 200
- File is plain text (not 404 or redirect)

**Content Quality (5 points)**
- Lists key documentation URLs
- Includes section descriptions
- Updated within 6 months
- No broken links in the manifest

### 5. AI Crawler Access (0-10 points)

Robots.txt rules control which AI crawlers can read your site.

**Common Crawlers Allowed (8 points)**
- GPTBot (OpenAI) allowed
- CCBot (Common Crawl, used by many AI tools) allowed
- anthropic-ai allowed
- Google-Extended allowed (for Bard/Gemini)
- Or: specific Allow rules for /docs/, /blog/, /api/ paths

**No Blanket Block (2 points)**
- Not "User-agent: * / Disallow: /"
- Disallow only applies to login/checkout/admin paths

### 6. Readability (0-10 points)

Clear writing helps both humans and AI understand your content.

**Sentence Clarity (5 points)**
- Average sentence length 15-20 words
- No passive voice ("The API was called" → "We called the API")
- One idea per sentence
- Transition words between paragraphs

**Jargon Handling (5 points)**
- Technical terms explained on first use
- Acronyms spelled out ("API (Application Programming Interface)")
- Code examples are commented
- Links to glossary or definitions

## Examples

### High-Scoring Page (92/100)

```markdown
# How to Reset Your Password

**TL;DR:** Click "Forgot Password" on the login page, enter your email, and follow the link we send you. The reset link expires in 24 hours.

If you have forgotten your password, we can send you a secure reset link by email:

1. Go to the [login page](https://example.com/login)
2. Click "Forgot Password"
3. Enter the email address associated with your account
4. Check your inbox for a reset link (arrives within 5 minutes)
5. Click the link and choose a new password

The reset link expires after 24 hours. If you do not receive the email, check your spam folder or contact support.

## Requirements
- Must be a registered user
- Email must be verified
- Cannot reuse your last 5 passwords
```

**Why it scores high:**
- Answer in paragraph 1 (30/30)
- Clean Markdown with numbered steps (30/30)
- Article schema with headline and datePublished (25/30)
- No llms.txt (0/10)
- AI crawlers allowed (10/10)
- Clear, direct writing (10/10)

**Total: 92/100**

### Low-Scoring Page (41/100)

```markdown
# User Account Management

Welcome to our comprehensive guide on user account management. In this article, we will explore the various aspects of managing your account, including security best practices and troubleshooting common issues.

## Background

Since our founding in 2020, we have been committed to providing secure and user-friendly account management. Our team has worked tirelessly to build robust systems...

[300 more words of company history]

## Password Reset Procedure

If a user has forgotten their password, the system provides a mechanism to reset it. This can be accomplished by navigating to the login interface and selecting the appropriate option.
```

**Why it scores low:**
- No answer until line 15 (8/30)
- Generic heading, buried answer (5/30)
- No structured data (0/30)
- No llms.txt (0/10)
- AI crawlers allowed (10/10)
- Passive voice, jargon (3/10)

**Total: 26/100**

## Optimization Tips

### For Documentation
1. Add llms.txt listing all doc pages
2. Put code examples before long explanations
3. Use FAQ schema for common questions
4. Add a "Quick Start" section at the top

### For E-commerce
1. Use Product schema with current prices
2. Answer "What is it?" before "Why buy it?"
3. Put specs and availability above reviews
4. Use clear headings like "Shipping & Returns"

### For Blogs
1. Answer the title question in paragraph 1
2. Use Article schema with author and date
3. Add related posts with descriptive links
4. Put key takeaways in a TL;DR box

### For SaaS
1. Lead with the value proposition
2. Use HowTo schema for setup guides
3. Explain acronyms (API, SDK, CLI) on first use
4. Put pricing info on the pricing page, not buried in docs
