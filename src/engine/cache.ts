import { registerExternalCacheDb } from "webcrawl/engine/cache.js";
import { db } from "../db/index.js";

registerExternalCacheDb(db as unknown as Parameters<typeof registerExternalCacheDb>[0]);

export * from "webcrawl/engine/cache.js";
