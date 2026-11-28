import { getPost } from "../../../src/blog/posts";
import { blogOgImage, OG_CONTENT_TYPE, OG_SIZE } from "../../../src/blog/og";

export const runtime = "nodejs";
export const alt = "Webcrawl blog post";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

type Props = { params: Promise<{ slug: string }> };

export default async function Image({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  return blogOgImage({
    title: post?.title ?? "Webcrawl Blog",
    eyebrow: post?.category ? `webcrawl.app/blog · ${post.category}` : "webcrawl.app/blog",
    figure: post?.figure,
  });
}
