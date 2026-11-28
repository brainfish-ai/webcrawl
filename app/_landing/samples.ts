/* Real /v1/demo results captured 2026-10-24 (AU). Regenerate by re-running the capture script. */
import type { DemoCard } from "../../src/demo";

export interface Sample { query: string; summary: string; latencyMs: number; cards: DemoCard[]; sources: string[] }

export const SAMPLES: Record<string, Sample> = {
  "general": {
    "query": "latest AI agent frameworks",
    "summary": "8 results found",
    "latencyMs": 1140,
    "cards": [
      {
        "kind": "link",
        "title": "LangGraph — Stateful, multi-actor AI agent framework",
        "subtitle": "Build resilient language agents as graphs with cycles, persistence, and human-in-the-loop control.",
        "url": "https://www.langchain.com/langgraph",
        "source": "langchain.com"
      },
      {
        "kind": "link",
        "title": "OpenAI Agents SDK — Lightweight multi-agent workflows",
        "subtitle": "Production-ready Python and TypeScript SDK for handoffs, guardrails, and built-in tracing.",
        "url": "https://openai.github.io/openai-agents-python/",
        "source": "openai.github.io"
      },
      {
        "kind": "link",
        "title": "Mastra — The TypeScript AI agent framework",
        "subtitle": "Workflows, RAG, tool calling, memory, and evals built natively for modern TypeScript stacks.",
        "url": "https://mastra.ai/",
        "source": "mastra.ai"
      },
      {
        "kind": "link",
        "title": "CrewAI — Role-playing autonomous AI agents",
        "subtitle": "Orchestrate collaborative AI agent crews and event-driven flows for complex enterprise tasks.",
        "url": "https://www.crewai.com/",
        "source": "crewai.com"
      },
      {
        "kind": "link",
        "title": "PydanticAI — Type-safe agent framework for Python",
        "subtitle": "Model-agnostic agent framework bringing FastAPI-style ergonomics and structured validation to LLMs.",
        "url": "https://ai.pydantic.dev/",
        "source": "ai.pydantic.dev"
      },
      {
        "kind": "link",
        "title": "Microsoft AutoGen — Event-driven multi-agent applications",
        "subtitle": "Asynchronous messaging and distributed agent runtime for autonomous and human-assisted workflows.",
        "url": "https://microsoft.github.io/autogen/",
        "source": "microsoft.github.io"
      },
      {
        "kind": "link",
        "title": "LlamaIndex Workflows — Event-driven agent orchestration",
        "subtitle": "Connect knowledge retrieval, tool use, and multi-step reasoning with Python and TypeScript.",
        "url": "https://docs.llamaindex.ai/",
        "source": "docs.llamaindex.ai"
      },
      {
        "kind": "link",
        "title": "Google Agent Development Kit (ADK)",
        "subtitle": "Open-source framework for building, evaluating, and deploying hierarchical multi-agent systems.",
        "url": "https://google.github.io/adk-docs/",
        "source": "google.github.io"
      }
    ],
    "sources": [
      "langchain.com",
      "openai.github.io",
      "mastra.ai",
      "crewai.com",
      "ai.pydantic.dev",
      "microsoft.github.io",
      "docs.llamaindex.ai",
      "google.github.io"
    ]
  },
  "shopping": {
    "query": "Sony WH-1000XM5",
    "summary": "6 stores compared",
    "latencyMs": 1689,
    "cards": [
      {
        "kind": "product",
        "title": "Sony - WH-1000XM5 Wireless Noise Cancelling Over-The-Ear Headphones - Black",
        "subtitle": "Best Buy Marketplace",
        "price": "$228",
        "priceValue": 227.99,
        "meta": [
          "In stock",
          "Free shipping",
          "★ 4.5"
        ],
        "url": "https://www.bestbuy.com/product/sony-wh-1000xm5-wireless-noise-cancelling-over-the-ear-headphones-black/J7XSRH5CXG/sku/12828985?ref=212&loc=marketplace",
        "source": "bestbuy.com",
        "best": true
      },
      {
        "kind": "product",
        "title": "SONY WH-1000XM5 Wireless Noise-Canceling Headphones - Silver",
        "subtitle": "Tri-state Camera",
        "price": "$240",
        "priceValue": 239.98,
        "meta": [
          "In stock",
          "Free shipping",
          "★ 4.5"
        ],
        "url": "https://tristatecamera.com/product/SONY_WH-1000XM5_Wireless_Noise-Canceling_Headphones_Silver_WH1000XM5-S_WH1000XM5S.html?refid=283",
        "source": "tristatecamera.com"
      },
      {
        "kind": "product",
        "title": "Sony Silver Over-Ear WH-1000XM5 Wireless Industry Leading Noise Canceling Headp…",
        "subtitle": "Abt Electronics",
        "price": "$243",
        "priceValue": 242.89,
        "meta": [
          "In stock",
          "Free shipping",
          "★ 4.5"
        ],
        "url": "https://www.abt.com/Sony-Silver-Over-Ear-WH-1000XM5-Wireless-Industry-Leading-Noise-Canceling-Headphones-WH1000XM5S/p/179542.html?utm_source=bing&utm_medium=sc_organic&utm_campaign=surfaces%20across%20google&utm_source=bing&utm_medium=sc_organic&utm_campaign=bing%20organic%20shopping&scid=scbplp179542&sc_intid=179542",
        "source": "abt.com"
      },
      {
        "kind": "product",
        "title": "Sony WH-1000XM5 Noise-Canceling Wireless Over-Ear Headphones (Black)",
        "subtitle": "Ted Electronics",
        "price": "$271",
        "priceValue": 270.99,
        "meta": [
          "In stock",
          "Free shipping",
          "★ 4.5"
        ],
        "url": "https://www.thetedstore.com/products/sony-wh-1000xm5blk-us",
        "source": "thetedstore.com"
      }
    ],
    "sources": [
      "bestbuy.com",
      "tristatecamera.com",
      "abt.com",
      "thetedstore.com"
    ]
  },
  "flights": {
    "query": "Sydney to Singapore",
    "summary": "6 fares found",
    "latencyMs": 1983,
    "cards": [
      {
        "kind": "flight",
        "title": "$195 Cheap Flights from Sydney to Singapore Changi",
        "subtitle": "SYD → SIN",
        "price": "A$195",
        "priceValue": 195,
        "meta": [],
        "url": "https://www.skyscanner.com.sg/routes/syd/sin/sydney-to-singapore-changi.html",
        "source": "skyscanner.com.sg",
        "best": true
      },
      {
        "kind": "flight",
        "title": "Sydney to Singapore",
        "subtitle": "Sydney → Singapore costs",
        "price": "A$300",
        "priceValue": 300,
        "meta": [
          "11 hours"
        ],
        "url": "https://www.rome2rio.com/s/Sydney/Singapore",
        "source": "rome2rio.com"
      },
      {
        "kind": "flight",
        "title": "Cheap Flights from Sydney to Singapore from $502",
        "subtitle": "Sydney → Singapore",
        "price": "A$502",
        "priceValue": 502,
        "meta": [],
        "url": "https://www.skyscanner.com.au/routes/syd/sg/sydney-to-singapore.html",
        "source": "skyscanner.com.au"
      },
      {
        "kind": "flight",
        "title": "Singapore Airlines",
        "subtitle": "SYD → SIN",
        "price": "Check Live Fare",
        "meta": [
          "7 hours",
          "Nonstop"
        ],
        "url": "https://www.directflights.com/SYD-SIN",
        "source": "directflights.com"
      }
    ],
    "sources": [
      "skyscanner.com.sg",
      "rome2rio.com",
      "skyscanner.com.au",
      "directflights.com"
    ]
  },
  "hotels": {
    "query": "hotels in Shibuya Tokyo",
    "summary": "6 stays compared",
    "latencyMs": 5531,
    "cards": [
      {
        "kind": "hotel",
        "title": "Hotel Indigo Tokyo Shibuya – boutique with a rooftop",
        "price": "¥40,000/night",
        "priceValue": 40000,
        "meta": [],
        "url": "https://www.tokyotourism.org/best-hotels-shibuya/",
        "source": "tokyotourism.org"
      },
      {
        "kind": "hotel",
        "title": "Hotel Sunroute Plaza Shinjuku",
        "subtitle": "2-3-1 Yoyogi, Tokyo, Tokyo Prefecture",
        "price": "$151/night",
        "priceValue": 151,
        "badge": "★★★",
        "meta": [
          "8.7 guest rating"
        ],
        "url": "https://www.kayak.com/Tokyo-Hotels-Hotel-Sunroute-Plaza-Shinjuku.76418.ksp",
        "source": "kayak.com",
        "image": "https://content.r9cdn.net/himg/e6/f9/88/expedia_group-76418-124719388-798106.jpg",
        "best": true
      },
      {
        "kind": "hotel",
        "title": "Cerulean Tower Tokyu Hotel, A Pan Pacific Partner Hotel",
        "subtitle": "Hotel in Shibuya Area, Tokyo",
        "price": "A$537/night",
        "priceValue": 537,
        "badge": "★★★★★",
        "meta": [
          "9.2 guest rating"
        ],
        "url": "https://www.booking.com/hotel/jp/cerulean-tower-tokyu.html",
        "source": "booking.com",
        "image": "https://cf.bstatic.com/xdata/images/hotel/square600/487006733.webp?k=b600888013aae829d43cd6f70e12b7851451386fc23104673b13383b9b315a3c&o="
      },
      {
        "kind": "hotel",
        "title": "Dormy Inn Premium Shibuya Jingumae – budget-plus with an onsen",
        "price": "¥14,000/night",
        "priceValue": 14000,
        "meta": [],
        "url": "https://www.tokyotourism.org/best-hotels-shibuya/",
        "source": "tokyotourism.org"
      },
      {
        "kind": "hotel",
        "title": "Hotel Indigo Tokyo Shibuya By IHG",
        "subtitle": "2-25-12 Dogenzaka, Tokyo, Tokyo Prefecture",
        "price": "$369/night",
        "priceValue": 369,
        "badge": "★★★★",
        "meta": [
          "9.1 guest rating"
        ],
        "url": "https://www.kayak.com/Tokyo-Hotels-Hotel-Indigo-Tokyo-Shibuya-By-IHG.1070660018.ksp",
        "source": "kayak.com",
        "image": "https://content.r9cdn.net/himg/6e/ea/97/leonardo-1070660018-165512693-609998.jpg"
      },
      {
        "kind": "hotel",
        "title": "Shibuya STREAM HOTEL",
        "subtitle": "Hotel in Shibuya Area, Tokyo",
        "price": "A$520/night",
        "priceValue": 520,
        "badge": "★★★★",
        "meta": [
          "9.1 guest rating"
        ],
        "url": "https://www.booking.com/hotel/jp/shibuya-stream-excel-tokyu.html",
        "source": "booking.com",
        "image": "https://cf.bstatic.com/xdata/images/hotel/square600/295512785.webp?k=3194396d37f0ebfd092b93985faf1bb21e4d68222878fbd42341f1a30712cb1f&o="
      }
    ],
    "sources": [
      "tokyotourism.org",
      "kayak.com",
      "booking.com"
    ]
  },
  "real-estate": {
    "query": "2 bedroom apartment Surry Hills",
    "summary": "6 listings found",
    "latencyMs": 2527,
    "cards": [
      {
        "kind": "property",
        "title": "1/30 Nobbs Street, Surry Hills NSW 2010",
        "price": "A$1,100/wk",
        "priceValue": 1100,
        "meta": [
          "2 bed",
          "2 bath",
          "1 car"
        ],
        "url": "https://www.homely.com.au/homes/1-30-nobbs-street-surry-hills-nsw-2010/13611620",
        "source": "homely.com.au"
      },
      {
        "kind": "property",
        "title": "6.03/46 Wentworth Ave, Surry Hills NSW 2010",
        "price": "A$1,350/wk",
        "priceValue": 1350,
        "meta": [
          "2 bed",
          "2 bath",
          "0 car"
        ],
        "url": "https://www.homely.com.au/homes/603-46-wentworth-ave-surry-hills-nsw-2010/13607921",
        "source": "homely.com.au"
      },
      {
        "kind": "property",
        "title": "13/21 Mary Street, Surry Hills NSW 2010",
        "price": "A$1,350/wk",
        "priceValue": 1350,
        "meta": [
          "2 bed",
          "2 bath",
          "1 car"
        ],
        "url": "https://www.homely.com.au/homes/13-21-mary-street-surry-hills-nsw-2010/7911133",
        "source": "homely.com.au"
      },
      {
        "kind": "property",
        "title": "67/230 Elizabeth Street, Surry Hills NSW 2010",
        "price": "A$1,100/wk",
        "priceValue": 1100,
        "meta": [
          "2 bed",
          "1 bath",
          "0 car"
        ],
        "url": "https://www.homely.com.au/homes/67-230-elizabeth-street-surry-hills-nsw-2010/13597562",
        "source": "homely.com.au"
      }
    ],
    "sources": [
      "homely.com.au"
    ]
  },
  "business": {
    "query": "coffee roasters Melbourne",
    "summary": "4 places found",
    "latencyMs": 2913,
    "cards": [
      {
        "kind": "business",
        "title": "Inglewood Coffee Roasters",
        "meta": [
          "+61 3 9354 5559"
        ],
        "url": "https://inglewoodcoffeeroasters.com.au/",
        "source": "inglewoodcoffeeroasters.com.au"
      },
      {
        "kind": "business",
        "title": "Wholesale Coffee Beans In Melbourne",
        "meta": [],
        "url": "https://inglewoodcoffeeroasters.com.au/pages/wholesale-coffee-beans",
        "source": "inglewoodcoffeeroasters.com.au"
      },
      {
        "kind": "business",
        "title": "Inglewood coffee cart",
        "meta": [],
        "url": "https://inglewoodcoffeeroasters.com.au/pages/coffee-cart-hire",
        "source": "inglewoodcoffeeroasters.com.au"
      },
      {
        "kind": "business",
        "title": "Down Under Cafe",
        "subtitle": "Level 1, 123 Collins Street, Melbourne, Victoria, 3000",
        "meta": [],
        "url": "https://downundercafe.com/",
        "source": "downundercafe.com"
      }
    ],
    "sources": [
      "inglewoodcoffeeroasters.com.au",
      "downundercafe.com"
    ]
  },
  "security": {
    "query": "openssl vulnerabilities",
    "summary": "5 CVEs found, 1 critical",
    "latencyMs": 2115,
    "cards": [
      {
        "kind": "cve",
        "title": "CVE-2026-105794",
        "subtitle": "MsQuic is a cross-platform C implementation of the IETF QUIC protocol exposed to C, C++, C#, and Rust. Prior to 2.4.20, 2.5.11, and 2.6.1, MsQuic clients using…",
        "badge": "9.1 Critical",
        "priceValue": 9.1,
        "meta": ["Published 2026-10-06"],
        "url": "https://nvd.nist.gov/vuln/detail/CVE-2026-105794",
        "source": "nvd.nist.gov"
      },
      {
        "kind": "cve",
        "title": "CVE-2026-116540",
        "subtitle": "netty-tcnative 2.0.66.Final before 2.0.84.Final built against OpenSSL 3.x contains a use-after-free vulnerability in ssl_tlsext_ticket_key_cb during session ti…",
        "badge": "8.2 High",
        "priceValue": 8.2,
        "meta": ["Published 2026-10-26"],
        "url": "https://nvd.nist.gov/vuln/detail/CVE-2026-116540",
        "source": "nvd.nist.gov"
      },
      {
        "kind": "cve",
        "title": "CVE-2026-84784",
        "subtitle": "Issue summary: A malicious remote peer may flood the local QUIC stack with NEW_CONNECTION_ID frames by avoiding a limit check on how many connection IDs the re…",
        "badge": "7.5 High",
        "priceValue": 7.5,
        "meta": ["openssl >=3.4.0 <3.4.8, >=3.5.0 <3.5.9, >=3.6.0…", "Fixed in 3.4.8", "Published 2026-09-29"],
        "url": "https://nvd.nist.gov/vuln/detail/CVE-2026-84784",
        "source": "nvd.nist.gov"
      },
      {
        "kind": "cve",
        "title": "CVE-2026-84783",
        "subtitle": "Issue summary: The first concurrent use of the same X.509 certificate by several threads may cause its cached extension data to be freed while another thread i…",
        "badge": "7.5 High",
        "priceValue": 7.5,
        "meta": ["openssl >=4.0.0 <4.0.3", "Fixed in 4.0.3", "Published 2026-09-29"],
        "url": "https://nvd.nist.gov/vuln/detail/CVE-2026-84783",
        "source": "nvd.nist.gov"
      },
      {
        "kind": "cve",
        "title": "CVE-2026-72897",
        "subtitle": "Issue summary: A TLS server that calls SSL_set_SSL_CTX() to switch a connection to a different SSL_CTX part way through a handshake may access memory beyond th…",
        "badge": "7.5 High",
        "priceValue": 7.5,
        "meta": ["openssl >=3.4.0 <3.4.8, >=3.5.0 <3.5.9, >=3.6.0…", "Fixed in 3.4.8", "Published 2026-09-29"],
        "url": "https://nvd.nist.gov/vuln/detail/CVE-2026-72897",
        "source": "nvd.nist.gov"
      },
    ],
    "sources": ["nvd.nist.gov"]
  },
  "news": {
    "query": "AI agents",
    "summary": "5 answers from 4 sources",
    "latencyMs": 924,
    "cards": [
      {
        "kind": "link",
        "title": "AI Agents Australia - Your AI Agent Runs Your Business",
        "subtitle": "Not a phone bot. A complete AI business agent that runs your entire trade business - phone, website, ads, bo…",
        "url": "https://aiagentsaustralia.com.au/",
        "source": "aiagentsaustralia.com.au"
      },
      {
        "kind": "link",
        "title": "Albanese demands answers from OpenAI as AI agent breaches Australian ...",
        "subtitle": "Prime Minister Anthony Albanese has revealed an AI agent, an autonomous software system, infiltrated an Aust…",
        "url": "https://7news.com.au/news/ai-agent-infiltrates-australian-government-website-prime-minister-says-c-22918422",
        "source": "7news.com.au"
      },
      {
        "kind": "link",
        "title": "Australia not alone as OpenAI agents hacked other websites",
        "subtitle": "OpenAI says dozens more third parties were affected by rogue agents bypassing website security controls, as …",
        "url": "https://www.abc.net.au/news/2026-09-26/openai-review-rogue-agents-australia-medicare-hack/107199074",
        "source": "abc.net.au"
      },
      {
        "kind": "link",
        "title": "Why did an OpenAI system hack Australia's health system - BBC",
        "subtitle": "What was hacked and why did it take Australia so long to realise? The hack was carried out by an AI agent - …",
        "url": "https://www.bbc.com/news/articles/cw24jm9rryy3o",
        "source": "bbc.com"
      }
    ],
    "sources": [
      "aiagentsaustralia.com.au",
      "7news.com.au",
      "abc.net.au",
      "bbc.com"
    ]
  }
};
