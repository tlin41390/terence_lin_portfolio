import { NextResponse } from "next/server";
import { slugify, SLUG_RE } from "@/lib/slug";
import { prisma } from "@/lib/prisma";
import { ensureAuthorId } from "@/lib/relations";
import { defaultProjects, type Project } from "@/lib/projectTypes";

export async function readProjects(): Promise<Project[]> {
  try {
    const rows = await prisma.project.findMany({
      orderBy: { createdAt: "asc" },
    });
    return rows.map((p) => {
      const project: Project = {
        slug: p.slug,
        name: p.name,
        summary: p.summary,
        tech: p.tech,
        bullets: p.bullets,
      };
      if (p.repo) project.repo = p.repo;
      if (p.demo) project.demo = p.demo;
      return project;
    });
  } catch {
    return defaultProjects;
  }
}

export function getProject(projects: Project[], slug: string) {
  return projects.find((p) => p.slug === slug);
}

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function asTech(v: unknown): string[] {
  const raw = Array.isArray(v)
    ? v.map((t) => String(t))
    : typeof v === "string"
      ? v.split(",")
      : [];
  return [...new Set(raw.map((t) => t.trim()).filter(Boolean))].slice(0, 8);
}

function asBullets(v: unknown): string[] {
  const raw = Array.isArray(v)
    ? v.map((b) => String(b))
    : typeof v === "string"
      ? v.split(/\r?\n/)
      : [];
  return raw.map((b) => b.trim()).filter(Boolean).slice(0, 10);
}

async function parseJsonBody(req: Request) {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseProjectInput(body: Record<string, unknown>): Project | NextResponse {
  const name = asString(body.name);
  const summary = asString(body.summary);

  if (!name) {
    return NextResponse.json(
      { ok: false, error: "field 'name' is required" },
      { status: 400 }
    );
  }
  if (name.length > 120) {
    return NextResponse.json(
      { ok: false, error: "field 'name' must be at most 120 characters" },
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

  const project: Project = {
    slug: "",
    name: name.slice(0, 120),
    summary: summary.slice(0, 300),
    tech: asTech(body.tech).map((t) => t.slice(0, 30)),
    bullets: asBullets(body.bullets).map((b) => b.slice(0, 300)),
  };
  const repo = asString(body.repo);
  const demo = asString(body.demo);
  if (repo) project.repo = repo.slice(0, 300);
  if (demo) project.demo = demo.slice(0, 300);
  return project;
}

export async function handleProjectsGet() {
  const projects = await readProjects();
  return NextResponse.json({ ok: true, projects });
}

export async function handleProjectsPost(req: Request) {
  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json(
      { ok: false, error: "invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = parseProjectInput(body);
  if (parsed instanceof NextResponse) return parsed;

  const rawSlug = asString(body.slug);
  const slug = slugify(rawSlug || parsed.name);
  if (!slug || !SLUG_RE.test(slug) || slug.length > 100) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "slug must be lowercase letters, numbers, and hyphens (e.g. my-project)",
      },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.project.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: `slug '${slug}' already exists` },
        { status: 409 }
      );
    }
    const authorId = await ensureAuthorId();
    await prisma.project.create({
      data: {
        slug,
        name: parsed.name,
        summary: parsed.summary,
        repo: parsed.repo ?? null,
        demo: parsed.demo ?? null,
        tech: parsed.tech,
        bullets: parsed.bullets,
        authorId,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not save the project, try again later" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, slug }, { status: 201 });
}

export async function handleProjectPut(slug: string, req: Request) {
  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json(
      { ok: false, error: "invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = parseProjectInput(body);
  if (parsed instanceof NextResponse) return parsed;

  try {
    const updated = await prisma.project.update({
      where: { slug },
      data: {
        name: parsed.name,
        summary: parsed.summary,
        repo: parsed.repo ?? null,
        demo: parsed.demo ?? null,
        tech: parsed.tech,
        bullets: parsed.bullets,
      },
    });
    const project: Project = {
      slug: updated.slug,
      name: updated.name,
      summary: updated.summary,
      tech: updated.tech,
      bullets: updated.bullets,
    };
    if (updated.repo) project.repo = updated.repo;
    if (updated.demo) project.demo = updated.demo;
    return NextResponse.json({ ok: true, project });
  } catch {
    return NextResponse.json(
      { ok: false, error: `no project with slug '${slug}'` },
      { status: 404 }
    );
  }
}

export async function handleProjectDelete(slug: string) {
  try {
    await prisma.project.delete({ where: { slug } });
    const remaining = await prisma.project.count();
    return NextResponse.json({ ok: true, remaining });
  } catch {
    return NextResponse.json(
      { ok: false, error: `no project with slug '${slug}'` },
      { status: 404 }
    );
  }
}
