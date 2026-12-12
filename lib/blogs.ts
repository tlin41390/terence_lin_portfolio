import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { slugify, SLUG_RE } from "@/lib/slug";
import { ensureAuthorId } from "@/lib/relations";

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  tags: string[];
  createdAt: string;
};

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function asTags(v: unknown): string[] {
  const raw = Array.isArray(v)
    ? v.map((t) => String(t))
    : typeof v === "string"
      ? v.split(",")
      : [];
  return [
    ...new Set(raw.map((t) => t.trim().toLowerCase()).filter(Boolean)),
  ].slice(0, 8);
}

async function parseJsonBody(req: Request) {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

type ParsedInput = { title: string; summary: string; content: string; tags: string[] };

function parseBlogInput(body: Record<string, unknown>): ParsedInput | NextResponse {
  const title = asString(body.title);
  const summary = asString(body.summary);
  const content = asString(body.content);
  const tags = asTags(body.tags);

  if (!title) {
    return NextResponse.json(
      { ok: false, error: "field 'title' is required" },
      { status: 400 }
    );
  }
  if (title.length > 200) {
    return NextResponse.json(
      { ok: false, error: "field 'title' must be at most 200 characters" },
      { status: 400 }
    );
  }
  if (!summary) {
    return NextResponse.json(
      { ok: false, error: "field 'summary' is required" },
      { status: 400 }
    );
  }
  if (summary.length > 300) {
    return NextResponse.json(
      { ok: false, error: "field 'summary' must be at most 300 characters" },
      { status: 400 }
    );
  }
  if (!content) {
    return NextResponse.json(
      { ok: false, error: "field 'content' is required" },
      { status: 400 }
    );
  }
  return { title, summary, content, tags };
}

export async function listPosts(): Promise<BlogPost[]> {
  try {
    const posts = await prisma.post.findMany({
      orderBy: { createdAt: "desc" },
    });
    return posts.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      content: p.content,
      tags: p.tags,
      createdAt: p.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function handleBlogsGet() {
  try {
    const posts = await prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      include: { author: true, _count: { select: { comments: true } } },
    });
    return NextResponse.json({
      ok: true,
      blogs: posts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        summary: p.summary,
        content: p.content,
        tags: p.tags,
        createdAt: p.createdAt.toISOString(),
        author: p.author.name,
        commentCount: p._count.comments,
      })),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not load the blog" },
      { status: 500 }
    );
  }
}

export async function handleBlogsPost(req: Request) {
  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json(
      { ok: false, error: "invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = parseBlogInput(body);
  if (parsed instanceof NextResponse) return parsed;

  const rawSlug = asString(body.slug);
  const slug = slugify(rawSlug || parsed.title);
  if (!slug || !SLUG_RE.test(slug) || slug.length > 100) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "slug must be lowercase letters, numbers, and hyphens (e.g. my-post)",
      },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.post.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: `slug '${slug}' already exists` },
        { status: 409 }
      );
    }
    const authorId = await ensureAuthorId();
    const post = await prisma.post.create({
      data: {
        slug,
        title: parsed.title.slice(0, 200),
        summary: parsed.summary.slice(0, 300),
        content: parsed.content.slice(0, 50000),
        tags: parsed.tags.map((t) => t.slice(0, 30)),
        authorId,
      },
    });
    return NextResponse.json(
      { ok: true, id: post.id, slug: post.slug },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not save the post, try again later" },
      { status: 500 }
    );
  }
}

export async function handleBlogPut(slug: string, req: Request) {
  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json(
      { ok: false, error: "invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = parseBlogInput(body);
  if (parsed instanceof NextResponse) return parsed;

  try {
    const existing = await prisma.post.findUnique({ where: { slug } });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: `no post with slug '${slug}'` },
        { status: 404 }
      );
    }
    const post = await prisma.post.update({
      where: { slug },
      data: {
        title: parsed.title.slice(0, 200),
        summary: parsed.summary.slice(0, 300),
        content: parsed.content.slice(0, 50000),
        tags: parsed.tags.map((t) => t.slice(0, 30)),
      },
    });
    return NextResponse.json({
      ok: true,
      post: { ...post, createdAt: post.createdAt.toISOString() },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not save the post, try again later" },
      { status: 500 }
    );
  }
}

export async function handleBlogDelete(slug: string) {
  try {
    const existing = await prisma.post.findUnique({ where: { slug } });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: `no post with slug '${slug}'` },
        { status: 404 }
      );
    }
    await prisma.post.delete({ where: { slug } });
    const remaining = await prisma.post.count();
    return NextResponse.json({ ok: true, remaining });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not delete the post" },
      { status: 500 }
    );
  }
}
