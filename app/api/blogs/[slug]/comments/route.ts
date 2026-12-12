import { handleCommentsGet, handleCommentPost } from "@/lib/comments";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> }
) {
  const { slug } = await ctx.params;
  return handleCommentsGet(slug);
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ slug: string }> }
) {
  const { slug } = await ctx.params;
  return handleCommentPost(slug, req);
}
