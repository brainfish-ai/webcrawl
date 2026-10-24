import { handleRegister } from "../../../src/mcp-oauth/handlers.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handleRegister;
