import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import {
  ApiError,
  BigRedCloudClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  buildUrl,
  createMcpTools,
} from "../src/index.js";

interface CapturedRequest {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const captured: CapturedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let attemptsFor429 = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      captured.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });

      if (url.pathname.endsWith("/v1/retryMe")) {
        attemptsFor429++;
        if (attemptsFor429 === 1) {
          return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true, attempts: attemptsFor429 });
      }
      if (url.pathname.endsWith("/v1/broken")) {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.pathname.endsWith("/v1/missing")) {
        return Response.json({ message: "not found" }, { status: 404 });
      }
      if (request.method === "DELETE") {
        return Response.json({ deleted: url.pathname });
      }
      return Response.json({ echo: { method: request.method, path: url.pathname, query: url.search, body } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/api`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): BigRedCloudClient {
  return new BigRedCloudClient({ baseUrl, apiKey: "test-key", maxRetries: 1, baseDelayMs: 1 });
}

describe("endpoint tables", () => {
  test("SDK and MCP expose the same 111 operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(111);
    expect(MCP_TOOLS.length).toBe(111);
    const operationIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(operationIds.size).toBe(111);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("every MCP tool has a Zod input schema with safeParse and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
  });
});

describe("SDK client", () => {
  test("GET list endpoint sends auth header and OData query", async () => {
    captured.length = 0;
    const client = makeClient();
    const result = await client.request<{ echo: { method: string; query: string } }>("GET", "/v1/accounts", {
      query: { $top: 2, $orderby: "id desc" },
    });
    expect(result.echo.method).toBe("GET");
    const sent = captured[0];
    expect(sent?.path).toBe("/api/v1/accounts");
    expect(sent?.authorization).toBe("Bearer test-key");
    expect(sent?.search).toContain("%24top=2");
  });

  test("path parameters are encoded into the URL", async () => {
    captured.length = 0;
    const client = makeClient();
    await client.request("GET", "/v1/customers/{itemId}/accountTrans", { pathParams: { itemId: 42 } });
    expect(captured[0]?.path).toBe("/api/v1/customers/42/accountTrans");
  });

  test("POST sends a JSON body with the JSON content type", async () => {
    captured.length = 0;
    const client = makeClient();
    await client.request("POST", "/v1/customers", { body: { name: "Acme", code: "C001" } });
    const sent = captured[0];
    expect(sent?.method).toBe("POST");
    expect(sent?.contentType?.startsWith("application/json")).toBe(true);
    expect(JSON.parse(sent?.body ?? "{}")).toEqual({ name: "Acme", code: "C001" });
  });

  test("DELETE forwards the concurrency timestamp query parameter", async () => {
    captured.length = 0;
    const client = makeClient();
    const result = await client.request<{ deleted: string }>("DELETE", "/v1/products/{id}", {
      pathParams: { id: 9 },
      query: { timestamp: "abc=" },
    });
    expect(result.deleted).toBe("/api/v1/products/9");
    expect(captured[0]?.search).toContain("timestamp=abc");
  });

  test("call() resolves an operation by operationId", async () => {
    captured.length = 0;
    const client = makeClient();
    await client.call("VatTypes_Get");
    expect(captured[0]?.path).toBe("/api/v1/vatTypes");
  });

  test("429 responses are retried", async () => {
    attemptsFor429 = 0;
    const client = makeClient();
    const result = await client.request<{ ok: boolean; attempts: number }>("GET", "/v1/retryMe");
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
  });

  test("non retryable errors raise ApiError with the status", async () => {
    const client = makeClient();
    let caught: unknown;
    try {
      await client.request("GET", "/v1/missing");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });

  test("malformed JSON on a successful response raises ApiError", async () => {
    const client = makeClient();
    await expect(client.request("GET", "/v1/broken")).rejects.toBeInstanceOf(ApiError);
  });

  test("buildUrl rejects missing path parameters", () => {
    expect(() => buildUrl("https://app.bigredcloud.com/api", "/v1/products/{id}")).toThrow();
  });
});

describe("MCP tools", () => {
  test("path parameter schema rejects an empty pathParams object", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Products_GetById");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ pathParams: {} });
    expect(parsed?.success).toBe(false);
  });

  test("handler executes the request for a valid input", async () => {
    captured.length = 0;
    const tools = createMcpTools({ baseUrl, apiKey: "mcp-key" });
    const tool = tools.find((entry) => entry.operationId === "Customers_GetById");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.parse({ pathParams: { id: 7 }, query: { needBalance: true } });
    const result = await tool?.handler(parsed ?? { pathParams: {}, query: {} });
    expect(captured[0]?.path).toBe("/api/v1/customers/7");
    expect(captured[0]?.search).toContain("needBalance=true");
    expect(result).toBeDefined();
  });

  test("handler posts a body for create operations", async () => {
    captured.length = 0;
    const tools = createMcpTools({ baseUrl });
    const tool = tools.find((entry) => entry.operationId === "Suppliers_Post");
    expect(tool).toBeDefined();
    const input = tool?.inputSchema.parse({ pathParams: {}, query: {}, body: { name: "Supplier" } });
    await tool?.handler(input ?? { pathParams: {}, query: {} });
    expect(captured[0]?.method).toBe("POST");
    expect(JSON.parse(captured[0]?.body ?? "{}")).toEqual({ name: "Supplier" });
  });
});
