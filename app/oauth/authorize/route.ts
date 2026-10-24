import { handleAuthorizeGet, handleAuthorizePost } from "../../../src/mcp-oauth/handlers.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleAuthorizeGet;
export const POST = handleAuthorizePost;
