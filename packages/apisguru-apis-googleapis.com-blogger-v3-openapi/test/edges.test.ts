import { describe, expect, test } from "bun:test";
import { BloggerClient, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { json, mockFetch } from "./mock-http";

describe("edges: encoding and header merging", () => {
  test("unicode and reserved characters in path parameters are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "b_1" }));
    await createClient({ fetch }).blogsGet({ blogId: "blög?x=1#frag" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/blogs/bl%C3%B6g%3Fx%3D1%23frag");
    expect(url.search).toBe("");
  });

  test("constructor extra headers are merged and can be overridden per client", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BloggerClient({ fetch, headers: { "X-Trace": "t-1", Accept: "text/plain" } });
    await client.usersGet({ userId: "u_1" });
    expect(calls[0]?.headers.get("X-Trace")).toBe("t-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("empty and null query values are dropped, false and zero are kept", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    await createClient({ fetch }).postsList({
      blogId: "b_1",
      maxResults: 0,
      fetchBodies: false,
      pageToken: "",
      labels: undefined,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("0");
    expect(url.searchParams.get("fetchBodies")).toBe("false");
    expect(url.searchParams.has("pageToken")).toBe(false);
    expect(url.searchParams.has("labels")).toBe(false);
  });
});

describe("edges: MCP input bounds", () => {
  test("oversized arrays and out-of-range numbers are rejected by the schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const server = createMcpServer(new BloggerClient({ fetch }));
    const tooMany = await server.callTool("pages_list", {
      blogId: "b_1",
      status: Array.from({ length: 17 }, () => "LIVE"),
    });
    expect(tooMany.isError).toBe(true);
    const tooBig = await server.callTool("blogs_get", { blogId: "b_1", maxPosts: 1001 });
    expect(tooBig.isError).toBe(true);
    const negative = await server.callTool("blogs_get", { blogId: "b_1", maxPosts: -1 });
    expect(negative.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("non-object input is rejected without reaching the transport", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new BloggerClient({ fetch }));
    expect((await server.callTool("users_get", "nope")).isError).toBe(true);
    expect((await server.callTool("users_get", null)).isError).toBe(true);
    expect((await server.callTool("users_get", [])).isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("an empty list response is returned as an empty object payload", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new BloggerClient({ fetch }));
    const result = await server.callTool("posts_list", { blogId: "b_1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });
});
