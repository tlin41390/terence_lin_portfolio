import { PrismaClient } from "@prisma/client";
import { readFileSync, existsSync } from "fs";

const db = new PrismaClient();

function loadJson(file) {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

const author = await db.author.upsert({
  where: { email: "linterence4@gmail.com" },
  update: { name: "Terence Lin" },
  create: { name: "Terence Lin", email: "linterence4@gmail.com" },
});
console.log(`author: ${author.name} (${author.email})`);

const blogs = loadJson("data/blogs.json");
if (Array.isArray(blogs)) {
  for (const b of blogs) {
    await db.post.upsert({
      where: { slug: b.slug },
      update: {
        title: b.title,
        summary: b.summary,
        content: b.content,
        tags: b.tags ?? [],
      },
      create: {
        slug: b.slug,
        title: b.title,
        summary: b.summary,
        content: b.content,
        tags: b.tags ?? [],
        createdAt: new Date(b.createdAt),
        authorId: author.id,
      },
    });
    console.log(`seeded post: ${b.slug}`);
  }
} else {
  console.log("data/blogs.json not found — skipping post seed");
}

const projects = loadJson("data/projects.json");
if (Array.isArray(projects)) {
  for (const p of projects) {
    await db.project.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        summary: p.summary,
        repo: p.repo ?? null,
        demo: p.demo ?? null,
        tech: p.tech ?? [],
        bullets: p.bullets ?? [],
        authorId: author.id,
      },
      create: {
        slug: p.slug,
        name: p.name,
        summary: p.summary,
        repo: p.repo ?? null,
        demo: p.demo ?? null,
        tech: p.tech ?? [],
        bullets: p.bullets ?? [],
        authorId: author.id,
      },
    });
    console.log(`seeded project: ${p.slug}`);
  }
} else {
  console.log("data/projects.json not found — skipping project seed");
}

const guestbook = loadJson("data/guestbook.json");
if (Array.isArray(guestbook)) {
  for (const g of guestbook) {
    const visitor = await db.visitor.upsert({
      where: { name: g.name },
      update: {},
      create: { name: g.name },
    });
    await db.guestbookEntry.upsert({
      where: { id: g.id },
      update: { message: g.message, visitorId: visitor.id },
      create: {
        id: g.id,
        message: g.message,
        createdAt: new Date(g.createdAt),
        visitorId: visitor.id,
      },
    });
    console.log(`seeded guestbook entry by ${g.name}`);
  }
} else {
  console.log("data/guestbook.json not found — skipping guestbook seed");
}

const submissions = loadJson("data/submissions.json");
if (Array.isArray(submissions)) {
  for (const s of submissions) {
    const visitor = await db.visitor.upsert({
      where: { name: s.name },
      update: { email: s.email },
      create: { name: s.name, email: s.email },
    });
    await db.contactSubmission.upsert({
      where: { id: s.id },
      update: {
        subject: s.subject,
        message: s.message,
        read: s.read === true,
        visitorId: visitor.id,
      },
      create: {
        id: s.id,
        subject: s.subject,
        message: s.message,
        read: s.read === true,
        submittedAt: new Date(s.submittedAt),
        visitorId: visitor.id,
      },
    });
    console.log(`seeded submission from ${s.name}`);
  }
} else {
  console.log("data/submissions.json not found — skipping submission seed");
}

const demoComments = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    visitorName: "anon",
    message: "first! love the terminal theme",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    visitorName: "abc",
    message: "this walkthrough helped me ship my own portfolio",
  },
];

const helloWorld = await db.post.findUnique({
  where: { slug: "hello-world" },
  select: { id: true },
});

if (helloWorld) {
  for (const c of demoComments) {
    const visitor = await db.visitor.upsert({
      where: { name: c.visitorName },
      update: {},
      create: { name: c.visitorName },
    });
    await db.comment.upsert({
      where: { id: c.id },
      update: { message: c.message, visitorId: visitor.id },
      create: {
        id: c.id,
        message: c.message,
        visitorId: visitor.id,
        postId: helloWorld.id,
      },
    });
    console.log(`seeded comment by ${c.visitorName} on hello-world`);
  }
} else {
  console.log("post 'hello-world' not found — skipping comment seed");
}

await db.$disconnect();
