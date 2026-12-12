"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { BlogPost } from "@/lib/blogs";
import type { BlogComment } from "@/lib/comments";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; post: BlogPost & { author?: string } };

type CommentState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; comments: BlogComment[] };

type CommentStatus =
  | { state: "idle" }
  | { state: "submitting" }
  | { state: "success" }
  | { state: "error"; message: string };

export default function BlogPostView() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const [state, setState] = useState<State>({ kind: "loading" });
  const [comments, setComments] = useState<CommentState>({ kind: "loading" });
  const [commentStatus, setCommentStatus] = useState<CommentStatus>({ state: "idle" });

  const loadComments = useCallback(async () => {
    setComments({ kind: "loading" });
    try {
      const res = await fetch(`/api/blogs/${encodeURIComponent(slug)}/comments`, {
        headers: { Accept: "application/json" },
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        comments?: BlogComment[];
        error?: string;
      } | null;
      if (!res.ok || !body?.ok || !Array.isArray(body.comments)) {
        setComments({
          kind: "error",
          message: body?.error ?? `endpoint returned ${res.status}`,
        });
        return;
      }
      setComments({ kind: "loaded", comments: body.comments });
    } catch {
      setComments({
        kind: "error",
        message:
          "network error: could not reach the comments API (the static export has no API — run `npm run dev`)",
      });
    }
  }, [slug]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/blogs", {
          headers: { Accept: "application/json" },
        });
        const body = (await res.json().catch(() => null)) as {
          ok?: boolean;
          blogs?: BlogPost[];
        } | null;
        if (cancelled) return;
        if (!res.ok || !body?.ok || !Array.isArray(body.blogs)) {
          setState({ kind: "error", message: `endpoint returned ${res.status}` });
          return;
        }
        const post = body.blogs.find((b) => b.slug === slug);
        setState(post ? { kind: "loaded", post } : { kind: "missing" });
      } catch {
        if (!cancelled) {
          setState({
            kind: "error",
            message:
              "network error: could not reach /api/blogs (the static export has no API — run `npm run dev`)",
          });
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (state.kind === "loaded") loadComments();
  }, [state, loadComments]);

  async function onCommentSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? ""),
      message: String(data.get("message") ?? ""),
    };

    setCommentStatus({ state: "submitting" });
    try {
      const res = await fetch(`/api/blogs/${encodeURIComponent(slug)}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !body?.ok) {
        setCommentStatus({
          state: "error",
          message: body?.error ?? `endpoint returned ${res.status}`,
        });
        return;
      }
      setCommentStatus({ state: "success" });
      form.reset();
      loadComments();
    } catch {
      setCommentStatus({
        state: "error",
        message: "network error: could not reach the server",
      });
    }
  }

  if (state.kind === "loading") {
    return <p className="dim">cat ~/blogs/{slug}.md …</p>;
  }

  if (state.kind === "error") {
    return <p className="err">{state.message}</p>;
  }

  if (state.kind === "missing") {
    return (
      <div>
        <p className="err">
          cat: ~/blogs/{slug}.md: No such file or directory
        </p>
        <p>
          <Link href="/blogs">cd ~/blogs</Link> back to all posts.
        </p>
      </div>
    );
  }

  const { post } = state;
  return (
    <article>
      <p className="faint">
        {post.author ? <>by {post.author} · </> : null}
        posted {new Date(post.createdAt).toLocaleString()}
      </p>
      <h1>{post.title}</h1>
      <p className="ok">{post.summary}</p>
      <p>
        {post.tags.map((t) => (
          <span key={t} className="tag" style={{ fontSize: "0.8rem" }}>
            {t}
          </span>
        ))}
      </p>
      <section className="window">
        <div className="window-bar">
          <span className="dot" />
          <span className="dot" />
          <span className="dot" />
          <span>~/blogs/{post.slug}.md</span>
        </div>
        <div className="window-body">
          <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{post.content}</p>
        </div>
      </section>

      <h2>comments — `tail -f comments.log`</h2>
      {comments.kind === "loading" && <p className="dim">loading comments …</p>}
      {comments.kind === "error" && (
        <div>
          <p className="err">{comments.message}</p>
          <p>
            <button className="btn" type="button" onClick={loadComments}>
              retry ↻
            </button>
          </p>
        </div>
      )}
      {comments.kind === "loaded" && comments.comments.length === 0 && (
        <p className="dim">no comments yet — start the thread.</p>
      )}
      {comments.kind === "loaded" && comments.comments.length > 0 && (
        <section className="window">
          <div className="window-bar">
            <span className="dot" />
            <span className="dot" />
            <span className="dot" />
            <span>{comments.comments.length} comment(s)</span>
          </div>
          <div className="window-body">
            {comments.comments.map((c) => (
              <p key={c.id} style={{ marginBottom: "0.8rem" }}>
                <span className="ok">{c.name}</span>
                <span className="faint">
                  {" "}
                  · {new Date(c.createdAt).toLocaleString()}
                </span>
                <br />
                {c.message}
              </p>
            ))}
          </div>
        </section>
      )}

      <form className="termform" onSubmit={onCommentSubmit}>
        <div>
          <label htmlFor="comment-name">name</label>
          <input
            id="comment-name"
            name="name"
            type="text"
            required
            maxLength={40}
            placeholder="anon"
          />
        </div>
        <div>
          <label htmlFor="comment-message">comment</label>
          <textarea
            id="comment-message"
            name="message"
            required
            maxLength={500}
            rows={3}
            placeholder="join the thread…"
          />
        </div>
        <button
          className="btn"
          type="submit"
          disabled={commentStatus.state === "submitting"}
        >
          {commentStatus.state === "submitting" ? "posting…" : "comment ▶"}
        </button>
        {commentStatus.state === "error" && (
          <p className="err">{commentStatus.message}</p>
        )}
      </form>

      <p className="footer-note">
        <Link href="/blogs">cd ..</Link> back to all posts.
      </p>
    </article>
  );
}
