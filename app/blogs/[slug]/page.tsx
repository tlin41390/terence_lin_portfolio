import type { Metadata } from "next";
import { listPosts } from "@/lib/blogs";
import BlogPostView from "@/components/BlogPostView";

export async function generateStaticParams() {
  const blogs = await listPosts();
  if (blogs.length === 0) return [{ slug: "_placeholder" }];
  return blogs.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const blogs = await listPosts();
  const description = blogs.find((b) => b.slug === slug)?.summary;
  return { title: `~/blogs/${slug}`, description };
}

export default function BlogPostPage() {
  return <BlogPostView />;
}
