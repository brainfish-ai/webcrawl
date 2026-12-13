"""Request parameter models for the Webcrawl Python SDK.

Response payloads stay loosely typed (dict) because the API grows faster than
the client. Request params use pydantic v2 for validation and serialization.
"""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional, Union

from pydantic import BaseModel, ConfigDict, Field


class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class SearchParams(_StrictModel):
    query: str
    category: Optional[str] = None
    subcategory: Optional[str] = None
    limit: Optional[int] = None
    country: Optional[str] = None
    region: Optional[str] = None
    city: Optional[str] = None
    timezone: Optional[str] = None
    tbs: Optional[str] = None
    sites: Optional[List[str]] = None
    include_domains: Optional[List[str]] = Field(default=None, alias="includeDomains")
    exclude_domains: Optional[List[str]] = Field(default=None, alias="excludeDomains")
    scrape_content: Optional[bool] = Field(default=None, alias="scrapeContent")


class ScrapeParams(_StrictModel):
    url: str
    formats: Optional[List[Literal["markdown", "links", "html"]]] = None
    no_cache: Optional[bool] = Field(default=None, alias="noCache")


class ParseParams(_StrictModel):
    url: Optional[str] = None
    base64: Optional[str] = None
    file_name: Optional[str] = Field(default=None, alias="fileName")
    content_type: Optional[str] = Field(default=None, alias="contentType")
    ocr: Optional[Literal["auto", "force", "off"]] = None
    pages: Optional[List[int]] = None
    max_ocr_pages: Optional[int] = Field(default=None, alias="maxOcrPages")
    language: Optional[str] = None
    captions: Optional[str] = None
    describe_video: Optional[bool] = Field(default=None, alias="describeVideo")
    async_: Optional[bool] = Field(default=None, alias="async")
    no_cache: Optional[bool] = Field(default=None, alias="noCache")


class MapParams(_StrictModel):
    url: str
    limit: Optional[int] = None
    search: Optional[str] = None


class CrawlParams(_StrictModel):
    url: str
    no_cache: Optional[bool] = Field(default=None, alias="noCache")
    max_pages: Optional[int] = Field(default=None, alias="maxPages")
    extract_structured: Optional[bool] = Field(default=None, alias="extractStructured")


class ExtractParams(_StrictModel):
    url: str
    prompt: Optional[str] = None
    schema_: Optional[Dict[str, Any]] = Field(default=None, alias="schema")


class RerankParams(_StrictModel):
    query: str
    documents: List[Union[str, Dict[str, Any]]]
    top_k: Optional[int] = Field(default=None, alias="topK")


class MonitorParams(_StrictModel):
    url: Optional[str] = None
    urls: Optional[List[str]] = None
    mode: Optional[Literal["page", "urls", "site"]] = None
    max_pages: Optional[int] = Field(default=None, alias="maxPages")
    name: Optional[str] = None
    interval_minutes: Optional[int] = Field(default=None, alias="intervalMinutes")
    watch_for: Optional[str] = Field(default=None, alias="watchFor")
    condition: Optional[Union[str, Dict[str, Any]]] = None
    notify_email: Optional[Union[str, bool]] = Field(default=None, alias="notifyEmail")
    webhook_url: Optional[str] = Field(default=None, alias="webhookUrl")


class MonitorUpdateParams(_StrictModel):
    id: str
    name: Optional[str] = None
    status: Optional[Literal["active", "paused"]] = None
    interval_minutes: Optional[int] = Field(default=None, alias="intervalMinutes")
    watch_for: Optional[str] = Field(default=None, alias="watchFor")
    condition: Optional[Union[str, Dict[str, Any]]] = None
    notify_email: Optional[Union[str, bool]] = Field(default=None, alias="notifyEmail")
    webhook_url: Optional[str] = Field(default=None, alias="webhookUrl")
    urls: Optional[List[str]] = None
    max_pages: Optional[int] = Field(default=None, alias="maxPages")


BUILTIN_TARGETS: List[Dict[str, str]] = [
    {
        "id": "llms-txt",
        "name": "llms.txt & AI Documentation Indexes",
        "returns": (
            "Structured sections, doc links, summaries, and full markdown "
            "manifest for LLM context ingestion"
        ),
        "requirements": "Built-in zero-key markdown manifest parser",
    },
    {
        "id": "github",
        "name": "GitHub Repositories, Issues & Releases",
        "returns": (
            "Repository metadata, stars/forks, topics, language, issue/PR "
            "threads, release notes, and README markdown"
        ),
        "requirements": "Built-in zero-key HTML/JSON inspector",
    },
    {
        "id": "arxiv",
        "name": "ArXiv & Academic Research Papers",
        "returns": (
            "Paper title, authors, abstract, primary subject, DOI, "
            "submission date, and direct PDF link"
        ),
        "requirements": "Built-in ArXiv + OpenAlex paper search",
    },
    {
        "id": "youtube-media",
        "name": "YouTube Videos, Audio & Media Files",
        "returns": (
            "Timestamped transcript Markdown, video title/channel/duration "
            "metadata, and spoken audio transcription"
        ),
        "requirements": "Built-in zero-key YouTube caption extractor",
    },
    {
        "id": "pdf-office",
        "name": "PDFs & Office Documents (DOCX, XLSX, PPTX)",
        "returns": (
            "Page-numbered Markdown, tables, native text extraction, "
            "automatic OCR on scanned pages"
        ),
        "requirements": "Built-in PDF and Office parsers",
    },
    {
        "id": "cve",
        "name": "Security Advisories & CVEs (NVD / OSV / CISA KEV)",
        "returns": (
            "Structured CVERecord with CVSS score, severity, CWEs, "
            "affected/fixed versions, and CISA KEV status"
        ),
        "requirements": "Built-in live NVD + OSV + CISA KEV enrichment",
    },
    {
        "id": "shopping",
        "name": "Shopping & Multi-Retailer Product Offers",
        "returns": (
            "AggregatedProduct & ProductOffer records with price, currency, "
            "stock availability, retailer, rating, and reviews"
        ),
        "requirements": "Zero-key local HTML/JSON-LD product extractor",
    },
    {
        "id": "travel",
        "name": "Flights & Hotels",
        "returns": (
            "Structured FlightOffer & HotelListing items with price, currency, "
            "airline/stops or star/guest rating"
        ),
        "requirements": "Zero-key local search + schema.org extractor",
    },
    {
        "id": "real-estate",
        "name": "Real Estate & Local Business Listings",
        "returns": (
            "PropertyListing & BusinessListing records with beds/baths, "
            "phone, address, rating, and hours"
        ),
        "requirements": "Zero-key local extractor",
    },
    {
        "id": "web",
        "name": "Websites, Docs & Single-Page Apps (SPAs)",
        "returns": (
            "Clean Markdown, title, metadata, canonical links, content hash, "
            "and evidence source tier"
        ),
        "requirements": "Zero-key local fetcher or webcrawl.app cloud",
    },
]
