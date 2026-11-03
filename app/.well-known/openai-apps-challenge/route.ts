import { appsChallengeResponse } from "../../../src/site/legal.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  return appsChallengeResponse();
}
