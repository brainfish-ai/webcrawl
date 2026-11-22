import {
  GITHUB_ENGINE,
  MCP_URL,
  NPM_MCP,
  NPM_WEBCRAWL,
  ORG_NAME,
  ORG_URL,
  SITE_ALTERNATE_NAME,
  SITE_NAME,
  SITE_URL,
  SOFTWARE_LICENSE,
  X_PROFILE,
  absoluteUrl,
} from "./site";

export type FaqPair = readonly [question: string, answer: string];

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAME,
    url: SITE_URL,
    logo: absoluteUrl("/icon.svg"),
    sameAs: [GITHUB_ENGINE, NPM_WEBCRAWL, NPM_MCP, X_PROFILE],
    parentOrganization: {
      "@type": "Organization",
      name: ORG_NAME,
      url: ORG_URL,
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAME,
    url: SITE_URL,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}

export function softwareApplicationJsonLd(description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    url: SITE_URL,
    description,
    isAccessibleForFree: true,
    license: SOFTWARE_LICENSE,
    codeRepository: GITHUB_ENGINE,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      description: "1,000 free credits a month",
    },
    provider: {
      "@type": "Organization",
      name: ORG_NAME,
      url: ORG_URL,
    },
    softwareHelp: absoluteUrl("/docs"),
    installUrl: NPM_WEBCRAWL,
    featureList: [
      "Web search",
      "Scrape to markdown",
      "Crawl",
      "Map",
      "Extract",
      "MCP server",
      "Self-hostable MIT engine",
    ],
    sameAs: [GITHUB_ENGINE, NPM_WEBCRAWL, NPM_MCP, MCP_URL],
  };
}

export function faqPageJsonLd(faq: readonly FaqPair[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: {
        "@type": "Answer",
        text: answer,
      },
    })),
  };
}

export function blogPostingJsonLd(post: {
  title: string;
  description: string;
  canonical: string;
  date: string;
  dateModified?: string;
  author: string;
  image: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.dateModified ?? post.date,
    author: {
      "@type": "Person",
      name: post.author,
    },
    publisher: {
      "@type": "Organization",
      name: ORG_NAME,
      url: ORG_URL,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/icon.svg"),
      },
    },
    image: absoluteUrl(post.image),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": post.canonical,
    },
    url: post.canonical,
  };
}

export function breadcrumbJsonLd(items: readonly { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function itemListJsonLd(input: {
  name: string;
  description?: string;
  path: string;
  items: readonly { name: string; path: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    url: absoluteUrl(input.path),
    numberOfItems: input.items.length,
    itemListElement: input.items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.path),
      item: absoluteUrl(item.path),
    })),
  };
}

export function webPageJsonLd(input: {
  title: string;
  description: string;
  path: string;
}) {
  const url = absoluteUrl(input.path);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: input.title,
    description: input.description,
    url,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}

export function webApplicationJsonLd(input: {
  name: string;
  description: string;
  path: string;
  applicationCategory?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    applicationCategory: input.applicationCategory ?? "DeveloperApplication",
    operatingSystem: "Web",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      description: "Capped free preview; signup for 1,000 monthly credits",
    },
    provider: {
      "@type": "Organization",
      name: ORG_NAME,
      url: ORG_URL,
    },
  };
}

export function techArticleJsonLd(input: {
  title: string;
  description: string;
  path: string;
  datePublished?: string;
}) {
  const url = absoluteUrl(input.path);
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: input.title,
    description: input.description,
    url,
    datePublished: input.datePublished ?? "2026-11-11",
    dateModified: input.datePublished ?? "2026-11-11",
    author: {
      "@type": "Organization",
      name: ORG_NAME,
      url: ORG_URL,
    },
    publisher: {
      "@type": "Organization",
      name: ORG_NAME,
      url: ORG_URL,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
  };
}

export function definedTermJsonLd(input: {
  term: string;
  description: string;
  path: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: input.term,
    description: input.description,
    url: absoluteUrl(input.path),
    inDefinedTermSet: absoluteUrl("/glossary"),
  };
}
