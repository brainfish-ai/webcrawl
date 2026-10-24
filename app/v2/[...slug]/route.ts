import { handleWebRequest } from "../../../src/api-bridge.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request): Promise<Response> {
  return handleWebRequest(req);
}
export async function POST(req: Request): Promise<Response> {
  return handleWebRequest(req);
}
export async function PATCH(req: Request): Promise<Response> {
  return handleWebRequest(req);
}
export async function DELETE(req: Request): Promise<Response> {
  return handleWebRequest(req);
}
export async function OPTIONS(req: Request): Promise<Response> {
  return handleWebRequest(req);
}
