import { NextResponse } from "next/server";
import {
  getMarkdownMirror,
  MARKDOWN_CONTENT_TYPE,
} from "../../../src/seo/markdown-mirrors";

export const runtime = "nodejs";
export const revalidate = 3600;

type Ctx = { params: Promise<{ slug?: string[] }> };

function pathFromSlug(slug?: string[]): string {
  if (!slug || slug.length === 0) return "/";
  return `/${slug.join("/")}`;
}

export async function GET(_req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  const htmlPath = pathFromSlug(slug);
  const body = getMarkdownMirror(htmlPath);
  if (!body) {
    return new NextResponse("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": MARKDOWN_CONTENT_TYPE,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
