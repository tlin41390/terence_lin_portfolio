import { prisma } from "@/lib/prisma";
import { site } from "@/lib/site";

export async function ensureAuthorId(): Promise<string> {
  const author = await prisma.author.upsert({
    where: { email: site.email },
    update: {},
    create: { name: site.name, email: site.email },
  });
  return author.id;
}

export async function ensureVisitor(name: string, email?: string) {
  return prisma.visitor.upsert({
    where: { name },
    update: email ? { email } : {},
    create: { name, email: email ?? null },
  });
}
