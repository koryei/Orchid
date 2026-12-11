import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MCP_TOOLS, callTool } from "../src/mcp";
import { DEFAULT_BASE_URL, SDK_ENDPOINTS, createClient, fillPath, request } from "../src/client";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve> | null = null;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = await req.text();
      recorded.push({
        method: req.method,
        pathname: url.pathname,
        search: url.search,
        authorization: req.headers.get("authorization"),
        contentType: req.headers.get("content-type"),
        body,
      });
      return Response.json({ path: url.pathname, method: req.method, query: url.search });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

describe("figshare SDK", () => {
  test("exposes the declared base url and endpoint manifest", () => {
    expect(DEFAULT_BASE_URL).toBe("https://api.figshare.com/v2");
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    expect(SDK_ENDPOINTS.some((e) => e.operationId === "articles_list")).toBe(true);
  });

  test("fills path parameters and encodes them", () => {
    expect(fillPath("/articles/{article_id}/files/{file_id}", { article_id: 1, file_id: 2 })).toBe(
      "/articles/1/files/2"
    );
    expect(() => fillPath("/articles/{article_id}", {})).toThrow("missing path parameter: article_id");
  });

  test("performs a GET request with query parameters and bearer token", async () => {
    recorded.length = 0;
    const res = await request("GET", "/articles", {}, {
      baseUrl,
      token: "secret-token",
      query: { page: 2, page_size: 5, skip: undefined },
    });
    expect(res.status).toBe(200);
    expect(res.ok).toBe(true);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.pathname).toBe("/articles");
    expect(recorded[0]?.search).toContain("page=2");
    expect(recorded[0]?.search).toContain("page_size=5");
    expect(recorded[0]?.search).not.toContain("skip");
    expect(recorded[0]?.authorization).toBe("Bearer secret-token");
  });

  test("sends a JSON body on POST", async () => {
    recorded.length = 0;
    const res = await request("POST", "/account/articles", {}, {
      baseUrl,
      body: { title: "Test article" },
    });
    expect(res.status).toBe(200);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.contentType).toContain("application/json");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ title: "Test article" });
  });

  test("createClient dispatches by operation id", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl });
    const res = await client.byOperation["article_file_details"]?.({ article_id: 10, file_id: 20 });
    expect(res?.status).toBe(200);
    expect(recorded[0]?.pathname).toBe("/articles/10/files/20");
  });

  test("parses JSON responses and keeps raw text", async () => {
    const res = await request("GET", "/categories", {}, { baseUrl });
    expect(res.data).toEqual({ path: "/categories", method: "GET", query: "" });
    expect(res.text).toContain("/categories");
  });

  test("MCP tools cover every SDK endpoint with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("MCP tool schema validates path parameters", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "private_article_file");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ article_id: 1, file_id: 2 }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ article_id: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ article_id: 1, file_id: 2, extra: true }).success).toBe(false);
  });

  test("MCP handler executes the request against the mock server", async () => {
    recorded.length = 0;
    const res = await callTool("article_details", { article_id: 42, baseUrl });
    expect(res.status).toBe(200);
    expect(recorded[0]?.pathname).toBe("/articles/42");
  });

  test("MCP handler rejects invalid input", async () => {
    await expect(callTool("article_details", {})).rejects.toThrow("invalid input for MCP tool article_details");
    await expect(callTool("unknown_tool", {})).rejects.toThrow("unknown MCP tool: unknown_tool");
  });
});
