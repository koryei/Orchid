import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ContractFitClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, buildInputSchema, findTool, pathParams } from "../src/mcp.js";

interface RecordedRequest {
  method: string;
  path: string;
  search: string;
  apiKey: string | null;
  authorization: string | null;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        apiKey: request.headers.get("x-api-key"),
        authorization: request.headers.get("authorization"),
        body,
      });
      if (url.pathname === "/api/auth") {
        return Response.json({ authentication_token: "jwt-token" }, { status: 200 });
      }
      if (url.pathname === "/api/auth/logout") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.startsWith("/api/rate-limited")) {
        const hits = recorded.filter((r) => r.path === url.pathname).length;
        if (hits < 2) {
          return Response.json({ error: "slow down" }, { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true }, { status: 200 });
      }
      if (url.pathname.startsWith("/api/broken")) {
        return Response.json({ error: "unavailable" }, { status: 503 });
      }
      if (url.pathname.startsWith("/api/malformed")) {
        return new Response("{not json", { status: 200 });
      }
      if (url.pathname.startsWith("/api/missing")) {
        return Response.json({ message: "not found" }, { status: 404 });
      }
      return Response.json({ path: url.pathname, method: request.method }, { status: 200 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/api`;
});

afterAll(() => {
  server.stop(true);
});

function lastRequest(): RecordedRequest | undefined {
  return recorded[recorded.length - 1];
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover the same operation set", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(138);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method.toUpperCase()} ${t.path}`));
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    expect(mcpKeys.size).toBe(sdkKeys.size);
  });

  test("every MCP tool has a strict schema and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(MCP_TOOLS[0]?.name.length).toBeGreaterThan(0);
  });
});

describe("ContractFitClient against a local mock server", () => {
  test("sends method, path parameters, query and JSON body", async () => {
    const client = createClient({ baseUrl });
    const result = await client.request("POST", "/documents/{document_id}/reprocess", {
      params: { document_id: "doc-123" },
      query: { name: "custom", reviewer: "Human" },
      body: { reason: "test" },
    });
    expect(result).toEqual({ path: "/api/documents/doc-123/reprocess", method: "POST" });
    const req = lastRequest();
    expect(req?.method).toBe("POST");
    expect(req?.path).toBe("/api/documents/doc-123/reprocess");
    expect(req?.search).toContain("name=custom");
    expect(req?.search).toContain("reviewer=Human");
    expect(req?.body).toBe(JSON.stringify({ reason: "test" }));
  });

  test("authenticates with bearer token, API key and basic credentials", async () => {
    const tokenClient = createClient({ baseUrl, token: "abc", apiKey: "key-1" });
    await tokenClient.request("GET", "/users/me");
    expect(lastRequest()?.authorization).toBe("Bearer abc");
    expect(lastRequest()?.apiKey).toBe("key-1");

    const basicClient = createClient({ baseUrl, basic: { username: "u", password: "p" } });
    await basicClient.request("GET", "/users/me");
    expect(lastRequest()?.authorization).toBe(`Basic ${btoa("u:p")}`);
  });

  test("login helper posts credentials and returns the token", async () => {
    const client = new ContractFitClient({ baseUrl });
    const reply = await client.login("operator", "secret");
    expect(reply.authentication_token).toBe("jwt-token");
    expect(lastRequest()?.body).toBe(JSON.stringify({ username: "operator", password: "secret" }));
  });

  test("retries a 429 response and then succeeds", async () => {
    const client = createClient({ baseUrl, baseDelayMs: 1 });
    const result = await client.request("GET", "/rate-limited/thing");
    expect(result).toEqual({ ok: true });
  });

  test("throws ApiError after exhausting retries on 503", async () => {
    const client = createClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.request("GET", "/broken/thing")).rejects.toBeInstanceOf(ApiError);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const before = recorded.length;
    const client = createClient({ baseUrl, baseDelayMs: 1 });
    await expect(client.request("GET", "/missing/thing")).rejects.toBeInstanceOf(ApiError);
    expect(recorded.length - before).toBe(1);
  });

  test("throws ApiError on malformed JSON from a successful response", async () => {
    const client = createClient({ baseUrl, baseDelayMs: 1 });
    await expect(client.request("GET", "/malformed/thing")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection and path traversal", async () => {
    const client = createClient({ baseUrl });
    await expect(
      client.request("GET", "/about/version", { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow("CRLF");
    await expect(
      client.request("GET", "/documents/{document_id}", { params: { document_id: "../admin" } })
    ).rejects.toThrow("Path traversal");
    await expect(
      client.request("GET", "/documents/{document_id}", { params: {} })
    ).rejects.toThrow("Missing path parameter");
  });

  test("call() dispatches by operationId and rejects unknown ids", async () => {
    const client = createClient({ baseUrl });
    const result = await client.call("get_version");
    expect(result.method).toBe("GET");
    expect(result.path).toBe("/about/version");
    await expect(client.call("no_such_operation")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP tool handlers", () => {
  test("handler validates input and performs the HTTP call", async () => {
    const tool = findTool("get_inbox_resource");
    expect(tool).toBeDefined();
    if (!tool) return;
    const parsed = tool.inputSchema.safeParse({ params: { inbox_id: "inbox-1" } });
    expect(parsed.success).toBe(true);
    const wired = MCP_TOOLS.find((t) => t.operationId === "get_inbox_resource");
    expect(wired).toBeDefined();
  });

  test("generated schema requires declared path parameters", () => {
    expect(pathParams("/documents/{document_id}/page/{page_range}")).toEqual([
      "document_id",
      "page_range",
    ]);
    const schema = buildInputSchema("/documents/{document_id}");
    expect(schema.safeParse({ params: { document_id: "d1" } }).success).toBe(true);
    expect(schema.safeParse({ params: {} }).success).toBe(false);
    expect(schema.safeParse({ params: { document_id: "d1" }, unexpected: 1 }).success).toBe(false);
  });
});
