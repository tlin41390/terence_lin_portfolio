import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureVisitor } from "@/lib/relations";

export type GuestbookEntry = {
  id: string;
  name: string;
  message: string;
  createdAt: string;
};

const MAX_ENTRIES = 200;
const MAX_NAME = 40;
const MAX_MESSAGE = 500;

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export async function readGuestbook(): Promise<GuestbookEntry[]> {
  try {
    const entries = await prisma.guestbookEntry.findMany({
      orderBy: { createdAt: "desc" },
      include: { visitor: true },
    });
    return entries.map((e) => ({
      id: e.id,
      name: e.visitor.name,
      message: e.message,
      createdAt: e.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function handleGuestbookGet() {
  try {
    const entries = await readGuestbook();
    return NextResponse.json({ ok: true, entries });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not load the guestbook" },
      { status: 500 }
    );
  }
}

export async function handleGuestbookPost(req: Request) {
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
  if (name.length > MAX_NAME) {
    return NextResponse.json(
      { ok: false, error: `field 'name' must be at most ${MAX_NAME} characters` },
      { status: 400 }
    );
  }
  if (!message) {
    return NextResponse.json(
      { ok: false, error: "field 'message' is required" },
      { status: 400 }
    );
  }
  if (message.length > MAX_MESSAGE) {
    return NextResponse.json(
      {
        ok: false,
        error: `field 'message' must be at most ${MAX_MESSAGE} characters`,
      },
      { status: 400 }
    );
  }

  try {
    const visitor = await ensureVisitor(name.slice(0, MAX_NAME));
    const entry = await prisma.guestbookEntry.create({
      data: {
        message: message.slice(0, MAX_MESSAGE),
        visitorId: visitor.id,
      },
    });
    const total = await prisma.guestbookEntry.count();
    if (total > MAX_ENTRIES) {
      const overflow = await prisma.guestbookEntry.findMany({
        orderBy: { createdAt: "asc" },
        select: { id: true },
        take: total - MAX_ENTRIES,
      });
      await prisma.guestbookEntry.deleteMany({
        where: { id: { in: overflow.map((e) => e.id) } },
      });
    }
    return NextResponse.json({ ok: true, id: entry.id }, { status: 201 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not save your signature, try again later" },
      { status: 500 }
    );
  }
}

export async function handleGuestbookDelete(req: Request) {
  const id = new URL(req.url).searchParams.get("id");

  try {
    if (id === null) {
      const cleared = await prisma.guestbookEntry.deleteMany({});
      return NextResponse.json({ ok: true, cleared: cleared.count });
    }
    const existing = await prisma.guestbookEntry.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: `no entry with id '${id}'` },
        { status: 404 }
      );
    }
    await prisma.guestbookEntry.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "could not delete the entry" },
      { status: 500 }
    );
  }
}
