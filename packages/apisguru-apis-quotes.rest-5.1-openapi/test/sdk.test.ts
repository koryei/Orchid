import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, QuotesClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool, createMcpTools, getTool, listTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
}

const recorded: Recorded[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve> | undefined;

function reset(): void {
  recorded.length = 0;
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
      });

      if (url.pathname === "/qod/languages") {
        return Response.json({
          success: { total: 3 },
          contents: { languages: ["en", "fr", "ta"] },
        });
      }
      if (url.pathname === "/qod" && request.method === "GET") {
        return Response.json({
          success: { total: 1 },
          contents: { quotes: [{ quote: "Stay hungry.", id: "abc" }] },
        });
      }
      if (url.pathname === "/quote/random") {
        return Response.json({
          success: { total: 1 },
          contents: { quotes: [{ quote: "Random.", author: "Someone", id: "rnd" }] },
        });
      }
      if (url.pathname === "/quote/tags/add") {
        return Response.json({ success: { total: 1 }, contents: { message: "Tags added" } });
      }
      if (url.pathname === "/quote" && request.method === "DELETE") {
        return new Response("{}", { headers: { "content-type": "application/xml" } });
      }
      if (url.pathname === "/quote/search") {
        return new Response("upstream exploded", { status: 503 });
      }
      return Response.json(
        { error: { code: 404, message: `Not Found: ${url.pathname}` } },
        { status: 404 }
      );
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function client(extra: Partial<ConstructorParameters<typeof QuotesClient>[0]> = {}): QuotesClient {
  return new QuotesClient({ baseUrl, maxRetries: 0, baseDelayMs: 1, ...extra });
}

describe("SDK", () => {
  test("exposes 100% of the OpenAPI operations in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(45);
    const keys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect(keys.has("GET /qod")).toBe(true);
    expect(keys.has("PATCH /qod")).toBe(true);
    expect(keys.has("GET /quote/search")).toBe(true);
    expect(keys.has("POST /quote/image/font/tags/remove")).toBe(true);
  });

  test("GET /qod/languages returns parsed JSON and sends the bearer token", async () => {
    reset();
    const result = await client({ apiKey: "secret-token" }).call("listQodLanguages");
    expect(result).toEqual({ success: { total: 3 }, contents: { languages: ["en", "fr", "ta"] } });
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.path).toBe("/qod/languages");
    expect(recorded[0]?.authorization).toBe("Bearer secret-token");
  });

  test("buildUrl encodes query parameters and blocks hostile paths", () => {
    const api = client();
    const url = api.buildUrl("/qod", { category: "inspire", language: "en", empty: "" });
    expect(url.pathname).toBe("/qod");
    expect(url.searchParams.get("category")).toBe("inspire");
    expect(url.searchParams.get("language")).toBe("en");
    expect(url.searchParams.has("empty")).toBe(false);

    expect(() => api.buildUrl("/\\evil.example.com/qod")).toThrow("origin mismatch");
    expect(() => api.buildUrl("/qod\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => new QuotesClient({ baseUrl: "ftp://quotes.rest" }).buildUrl("/qod")).toThrow(
      "Unsupported protocol"
    );
  });

  test("DELETE /quote handles an empty XML body", async () => {
    reset();
    const result = await client().requestPath("DELETE", "/quote", { id: "q1" });
    expect(result).toEqual({});
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.query).toContain("id=q1");
  });

  test("non-2xx responses throw ApiError with the status", async () => {
    reset();
    const api = client();
    let caught: unknown = null;
    try {
      await api.call("searchQuotes", { query: "life" });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect(caught instanceof ApiError ? caught.status : 0).toBe(503);
  });

  test("unknown operation ids are rejected before any request", async () => {
    reset();
    let message = "";
    try {
      await client().call("doesNotExist");
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unknown operationId");
    expect(recorded).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("has one tool per endpoint with a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const tool = getTool("addQuoteTag");
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/quote/tags/add");
    expect(tool?.inputSchema.safeParse({ id: "q1", tags: "a,b" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ id: "q1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "q1", tags: "a", extra: "nope" }).success).toBe(false);
  });

  test("handlers execute real requests through the SDK client", async () => {
    reset();
    const tools = listTools();
    expect(tools.some((tool) => tool.name === "randomQuote")).toBe(true);

    const wired = createMcpTools({ client: client() });
    const randomTool = wired.find((tool) => tool.name === "randomQuote");
    expect(randomTool).toBeDefined();
    if (!randomTool) {
      throw new Error("randomQuote tool missing");
    }
    const result = await randomTool.handler({ limit: "1" });
    expect(result).toEqual({
      success: { total: 1 },
      contents: { quotes: [{ quote: "Random.", author: "Someone", id: "rnd" }] },
    });
    expect(recorded.at(-1)?.path).toBe("/quote/random");
    expect(recorded.at(-1)?.query).toContain("limit=1");
  });

  test("callTool routes by name and rejects unknown tools", async () => {
    reset();
    const wired = createMcpTools({ client: client() });
    const qod = wired.find((tool) => tool.name === "getQod");
    expect(qod).toBeDefined();
    if (!qod) {
      throw new Error("getQod tool missing");
    }
    const result = await qod.handler({ category: "inspire" });
    expect(result).toEqual({
      success: { total: 1 },
      contents: { quotes: [{ quote: "Stay hungry.", id: "abc" }] },
    });
    expect(recorded.at(-1)?.query).toContain("category=inspire");

    let message = "";
    try {
      await callTool("nope");
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unknown MCP tool");
  });
});
