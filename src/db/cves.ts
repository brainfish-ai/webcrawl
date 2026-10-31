import { registerExternalCveDb } from "webcrawl/extract/cve-cache.js";
import { getPgPool } from "./index.js";
import { CVE_SCHEMA_SQL } from "./schema.js";

registerExternalCveDb({ getPgPool, CVE_SCHEMA_SQL });

export * from "webcrawl/extract/cve-cache.js";
