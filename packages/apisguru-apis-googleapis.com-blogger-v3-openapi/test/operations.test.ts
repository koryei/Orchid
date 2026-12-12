import { describe, expect, test } from "bun:test";
import { BloggerClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./mock-http";
import { registerErrorSurfaceTests } from "./patch-error-surface";

const page = { id: "pg_1", title: "About", status: "LIVE", kind: "blogger#page" };
const comment = { id: "c_1", content: "nice", status: "LIVE", kind: "blogger#comment" };

describe("SDK: read operations not covered elsewhere", () => {
  test("blogsGetByUrl sends url as a query parameter with view", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "b_1", name: "Orchid" }));
    const client = createClient({ fetch });
    const blog = await client.blogsGetByUrl({ url: "https://orchid.example.com", view: "READER" });
    expect(blog.name).toBe("Orchid");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/blogs/byurl");
    expect(url.searchParams.get("url")).toBe("https://orchid.example.com");
    expect(url.searchParams.get("view")).toBe("READER");
  });

  test("commentsListByBlog forwards date filters and repeated status values", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.commentsListByBlog({
      blogId: "b_1",
      startDate: "2024-01-01T00:00:00Z",
      endDate: "2024-02-01T00:00:00Z",
      status: ["LIVE", "SPAM"],
      maxResults: 5,
      pageToken: "tok",
      fetchBodies: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/blogs/b_1/comments");
    expect(url.searchParams.getAll("status")).toEqual(["LIVE", "SPAM"]);
    expect(url.searchParams.get("startDate")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("endDate")).toBe("2024-02-01T00:00:00Z");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("fetchBodies")).toBe("true");
  });

  test("pageViewsGet repeats the range parameter and postsSearch sends q", async () => {
    const { fetch, calls } = mockFetch(() => json({ blogId: "b_1", counts: [] }));
    const client = createClient({ fetch });
    await client.pageViewsGet({ blogId: "b_1", range: ["all", "7DAYS"] });
    await client.postsSearch({ blogId: "b_1", q: "orchid", fetchBodies: true });
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("range")).toEqual(["all", "7DAYS"]);
    const search = new URL(calls[1]?.url ?? "");
    expect(search.pathname).toBe("/v3/blogs/b_1/posts/search");
    expect(search.searchParams.get("q")).toBe("orchid");
    expect(search.searchParams.get("fetchBodies")).toBe("true");
  });

  test("postsGetByPath and postsGet forward optional read parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "p_1" }));
    const client = createClient({ fetch });
    await client.postsGetByPath({ blogId: "b_1", path: "/2024/01/hello.html", maxComments: 2 });
    await client.postsGet({ blogId: "b_1", postId: "p_1", fetchImages: true, maxComments: 4 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/blogs/b_1/posts/bypath");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("path")).toBe("/2024/01/hello.html");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v3/blogs/b_1/posts/p_1");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("fetchImages")).toBe("true");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("maxComments")).toBe("4");
  });

  test("user-centric reads address their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "u_1" }));
    const client = createClient({ fetch });
    await client.usersGet({ userId: "u_1" });
    await client.blogsListByUser({ userId: "u_1", role: ["ADMIN", "AUTHOR"], fetchUserInfo: true });
    await client.blogUserInfosGet({ userId: "u_1", blogId: "b_1", maxPosts: 1 });
    await client.postUserInfosList({ userId: "u_1", blogId: "b_1", labels: "a,b" });
    await client.postUserInfosGet({ userId: "u_1", blogId: "b_1", postId: "p_1", maxComments: 3 });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v3/users/u_1",
      "/v3/users/u_1/blogs",
      "/v3/users/u_1/blogs/b_1",
      "/v3/users/u_1/blogs/b_1/posts",
      "/v3/users/u_1/blogs/b_1/posts/p_1",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.getAll("role")).toEqual(["ADMIN", "AUTHOR"]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("fetchUserInfo")).toBe("true");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("labels")).toBe("a,b");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("maxComments")).toBe("3");
  });

  test("xgafv is renamed to the JSON-safe $.xgafv query key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await createClient({ fetch }).usersGet({ userId: "u_1", xgafv: "2", alt: "json" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("xgafv")).toBeNull();
    expect(url.searchParams.get("alt")).toBe("json");
  });
});

describe("SDK: write operations not covered elsewhere", () => {
  test("page writes use the right verbs and bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const client = createClient({ fetch });
    await client.pagesInsert({ blogId: "b_1", isDraft: true }, { title: "About" });
    await client.pagesPatch({ blogId: "b_1", pageId: "pg_1", publish: true }, { title: "A" });
    await client.pagesUpdate({ blogId: "b_1", pageId: "pg_1", revert: true }, { title: "B" });
    await client.pagesPublish({ blogId: "b_1", pageId: "pg_1" });
    await client.pagesRevert({ blogId: "b_1", pageId: "pg_1" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v3/blogs/b_1/pages",
      "PATCH /v3/blogs/b_1/pages/pg_1",
      "PUT /v3/blogs/b_1/pages/pg_1",
      "POST /v3/blogs/b_1/pages/pg_1/publish",
      "POST /v3/blogs/b_1/pages/pg_1/revert",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "About" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("isDraft")).toBe("true");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("publish")).toBe("true");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("revert")).toBe("true");
    expect(calls[3]?.body).toBeNull();
    expect(calls[4]?.body).toBeNull();
  });

  test("comment moderation operations address the comment sub-resources", async () => {
    const { fetch, calls } = mockFetch(() => json(comment));
    const client = createClient({ fetch });
    await client.commentsGet({ blogId: "b_1", postId: "p_1", commentId: "c_1", view: "ADMIN" });
    await client.commentsApprove({ blogId: "b_1", postId: "p_1", commentId: "c_1" });
    await client.commentsRemoveContent({ blogId: "b_1", postId: "p_1", commentId: "c_1" });
    await client.commentsMarkAsSpam({ blogId: "b_1", postId: "p_1", commentId: "c_1" });
    await client.commentsList({ blogId: "b_1", postId: "p_1", status: "LIVE", maxResults: 2 });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v3/blogs/b_1/posts/p_1/comments/c_1",
      "POST /v3/blogs/b_1/posts/p_1/comments/c_1/approve",
      "POST /v3/blogs/b_1/posts/p_1/comments/c_1/removecontent",
      "POST /v3/blogs/b_1/posts/p_1/comments/c_1/spam",
      "GET /v3/blogs/b_1/posts/p_1/comments",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("ADMIN");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("status")).toBe("LIVE");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("maxResults")).toBe("2");
  });
});

registerErrorSurfaceTests();

describe("MCP: catalogue completeness", () => {
  test("every tool name is unique, snake_case and backed by a strict schema", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toHaveLength(SDK_ENDPOINTS.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z0-9_]+$/);
    }
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ unknownKey: "x" });
      expect(parsed.success).toBe(false);
    }
  });

  test("listTools mirrors the catalogue and callTool dispatches by name", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const server = createMcpServer(new BloggerClient({ fetch }));
    expect(server.listTools().map((entry) => entry.name)).toEqual(MCP_TOOLS.map((t) => t.name));
    const result = await server.callTool("pages_get", { blogId: "b_1", pageId: "pg_1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").id).toBe("pg_1");
    expect(calls).toHaveLength(1);
  });

  test("optional parameters and empty inputs are handled per operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const server = createMcpServer(new BloggerClient({ fetch }));
    const listed = await server.callTool("post_user_infos_list", { userId: "u_1", blogId: "b_1" });
    expect(listed.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
    const missing = await server.callTool("post_user_infos_get", { userId: "u_1" });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("a schema-valid body is forwarded and an invalid body is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const tools = createMcpTools(new BloggerClient({ fetch }));
    const insert = tools.find((entry) => entry.name === "pages_insert");
    if (!insert) {
      throw new Error("pages_insert tool missing");
    }
    const ok = await insert.handler({ blogId: "b_1", body: { title: "About" } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "About" });
    const bad = await insert.handler({ blogId: "b_1", body: { title: 42 } });
    expect(bad.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("moderation tools report the moderated id", async () => {
    const { fetch } = mockFetch(() => json(comment));
    const server = createMcpServer(new BloggerClient({ fetch }));
    const approved = await server.callTool("comments_approve", {
      blogId: "b_1",
      postId: "p_1",
      commentId: "c_1",
    });
    expect(approved.isError).toBeUndefined();
    expect(JSON.parse(approved.content[0]?.text ?? "{}").id).toBe("c_1");
    const deleted = await server.callTool("comments_delete", {
      blogId: "b_1",
      postId: "p_1",
      commentId: "c_1",
    });
    expect(deleted.content[0]?.text).toBe('{"deleted":"c_1"}');
  });
});
