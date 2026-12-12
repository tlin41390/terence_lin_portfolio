import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureVisitor } from "@/lib/relations";

export type BlogComment = {
  id: string;
  name: string;
  message: string;
  createdAt: string;
};

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

async function findPostId(slug: string): Promise<string | null> {
  const post = await prisma.post.findUnique({
    where: { slug },
    select: { id: true },
  });
  return post?.id ?? null;
}

export async function handleCommentsGet(slug: string) {
  try {
    const postId = await findPostId(slug);
    if (!postId) {
      return NextResponse.json(
        { ok: false, error: `no post with slug '${slug}'` },
        { status: 404 }
      );
    }
    const comments = await prisma.comment.findMany({
      where: { postId },
      orderBy: { createdAt: "asc" },
      include: { visitor: true },
    });
    return NextResponse.json({
      ok: true,
      comments: comments.map((c) => ({
        id: c.id,
        name: c.visitor.name,
        message: c.message,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not load comments" },
      { status: 500 }
    );
  }
}

export async function handleCommentPost(slug: string, req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid JSON body" },
      { status: 400 }
    );
  }

  const name = asString(body.name);
  const message = asString(body.message);
  if (!name) {
    return NextResponse.json(
      { ok: false, error: "field 'name' is required" },
      { status: 400 }
    );
  }
  if (name.length > 40) {
    return NextResponse.json(
      { ok: false, error: "field 'name' must be at most 40 characters" },
      { status: 400 }
    );
  }
  if (!message) {
    return NextResponse.json(
      { ok: false, error: "field 'message' is required" },
      { status: 400 }
    );
  }
  if (message.length > 500) {
    return NextResponse.json(
      { ok: false, error: "field 'message' must be at most 500 characters" },
      { status: 400 }
    );
  }

  try {
    const postId = await findPostId(slug);
    if (!postId) {
      return NextResponse.json(
        { ok: false, error: `no post with slug '${slug}'` },
        { status: 404 }
      );
    }
    const visitor = await ensureVisitor(name.slice(0, 40));
    const comment = await prisma.comment.create({
      data: {
        message: message.slice(0, 500),
        postId,
        visitorId: visitor.id,
      },
    });
    return NextResponse.json(
      { ok: true, id: comment.id },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not save your comment, try again later" },
      { status: 500 }
    );
  }
}
