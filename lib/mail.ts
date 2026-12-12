import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import type { Submission } from "@/lib/submissions";

function unauthorized(reason: string) {
  return NextResponse.json({ ok: false, error: reason }, { status: 401 });
}

function isAdmin(req: Request): boolean {
  const expected = process.env.ADMIN_KEY ?? "";
  if (!expected) return false;
  const provided = req.headers.get("x-admin-key") ?? "";
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function toWire(
  s: { id: string; subject: string; message: string; read: boolean; submittedAt: Date; visitor: { name: string; email: string | null } }
): Submission {
  return {
    id: s.id,
    name: s.visitor.name,
    email: s.visitor.email ?? "",
    subject: s.subject,
    message: s.message,
    read: s.read,
    submittedAt: s.submittedAt.toISOString(),
  };
}

export async function handleMailGet(req: Request) {
  if (!isAdmin(req)) {
    return unauthorized(
      process.env.ADMIN_KEY
        ? "locked — invalid or missing admin key ('mail login <key>')"
        : "locked — ADMIN_KEY is not configured on the server"
    );
  }
  try {
    const submissions = await prisma.contactSubmission.findMany({
      orderBy: { submittedAt: "desc" },
      include: { visitor: true },
    });
    return NextResponse.json({
      ok: true,
      messages: submissions.map(toWire),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not load the inbox" },
      { status: 500 }
    );
  }
}

export async function handleMailPatch(req: Request) {
  if (!isAdmin(req)) {
    return unauthorized(
      process.env.ADMIN_KEY
        ? "locked — invalid or missing admin key ('mail login <key>')"
        : "locked — ADMIN_KEY is not configured on the server"
    );
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid JSON body" },
      { status: 400 }
    );
  }

  const id = typeof body.id === "string" ? body.id : "";
  if (!id) {
    return NextResponse.json(
      { ok: false, error: "field 'id' is required" },
      { status: 400 }
    );
  }
  if (typeof body.read !== "boolean") {
    return NextResponse.json(
      { ok: false, error: "field 'read' must be a boolean" },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.contactSubmission.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: `no message with id '${id}'` },
        { status: 404 }
      );
    }
    const updated = await prisma.contactSubmission.update({
      where: { id },
      data: { read: body.read },
      include: { visitor: true },
    });
    return NextResponse.json({ ok: true, message: toWire(updated) });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not update the message" },
      { status: 500 }
    );
  }
}

export async function handleMailDelete(req: Request) {
  if (!isAdmin(req)) {
    return unauthorized(
      process.env.ADMIN_KEY
        ? "locked — invalid or missing admin key ('mail login <key>')"
        : "locked — ADMIN_KEY is not configured on the server"
    );
  }
  const id = new URL(req.url).searchParams.get("id");

  try {
    if (id === null) {
      const cleared = await prisma.contactSubmission.deleteMany({});
      return NextResponse.json({ ok: true, cleared: cleared.count });
    }
    const existing = await prisma.contactSubmission.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: `no message with id '${id}'` },
        { status: 404 }
      );
    }
    await prisma.contactSubmission.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not delete the message" },
      { status: 500 }
    );
  }
}
