import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
} from "../src/index";

interface Captured {
  method: string;
  path: string;
  query: string;
  authorization: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("Authorization") ?? "",
      });
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ error: "not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/flaky")) {
        return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      }
      return new Response(JSON.stringify({ kind: "content#account", path: url.pathname }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/content/v2`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, accessToken: "test-token", maxRetries: 1, baseDelayMs: 1 });
}

describe("SDK_ENDPOINTS parity", () => {
  test("every endpoint is unique and has a method, path and operationId", () => {
    const keys = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toMatch(/^(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)$/);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      keys.add(`${endpoint.method} ${endpoint.path}`);
    }
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
  });

  test("the spec's path-parameterised operations are all present", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /{merchantId}/accounts/{accountId}")).toBe(true);
    expect(keys.has("POST /{merchantId}/orders/{orderId}/cancelLineItem")).toBe(true);
    expect(keys.has("DELETE /{merchantId}/pos/{targetMerchantId}/store/{storeCode}")).toBe(true);
    expect(keys.has("PUT /{merchantId}/shippingsettings/{accountId}")).toBe(true);
    expect(keys.has("GET /accounts/authinfo")).toBe(true);
  });
});

describe("OrchidClient against a local mock server", () => {
  test("GET with path params hits the encoded URL and sends the bearer token", async () => {
    captured.length = 0;
    const result = await client().call<{ kind: string }>("GET", "/{merchantId}/accounts/{accountId}", {
      pathParams: { merchantId: "123", accountId: "a b" },
      query: { maxResults: 10 },
    });
    expect(result.kind).toBe("content#account");
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/content/v2/123/accounts/a%20b");
    expect(last?.query).toContain("maxResults=10");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("POST reaches the merchant-scoped path", async () => {
    captured.length = 0;
    await client().call("POST", "/{merchantId}/products", {
      pathParams: { merchantId: "7" },
      body: { offerId: "sku-1" },
    });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/content/v2/7/products");
  });

  test("callByOperationId resolves the operation table", async () => {
    captured.length = 0;
    await client().callByOperationId("content.accounts.authinfo");
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/content/v2/accounts/authinfo");
  });

  test("non-2xx responses throw ApiError with the status", async () => {
    const error = await client()
      .call("GET", "/{merchantId}/accounts/{accountId}", { pathParams: { merchantId: "1", accountId: "missing" } })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  test("retryable statuses are retried before failing", async () => {
    const attempts = captured.length;
    const error = await client()
      .call("GET", "/{merchantId}/accounts/{accountId}", { pathParams: { merchantId: "1", accountId: "flaky" } })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(captured.length - attempts).toBe(2);
  });

  test("unknown endpoints and missing path params are rejected", async () => {
    await expect(client().call("GET", "/nope")).rejects.toThrow(/Unknown endpoint/);
    await expect(client().call("GET", "/{merchantId}/accounts")).rejects.toThrow(/Missing path parameter/);
  });
});

describe("MCP tools", () => {
  test("every SDK endpoint has a tool with a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name).toMatch(/^[a-z0-9_]+$/);
    }
  });

  test("path-parameter schemas reject empty input and accept valid input", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.path === "/{merchantId}/accounts/{accountId}" && entry.method === "GET"
    );
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ merchantId: "1", accountId: "2" }).success).toBe(true);
  });

  test("a tool handler performs the HTTP call and returns text content", async () => {
    captured.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "content.accounts.authinfo");
    expect(tool).toBeDefined();
    const result = await tool?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.type).toBe("text");
    expect(captured[captured.length - 1]?.path).toBe("/content/v2/accounts/authinfo");
  });

  test("the MCP server dispatches by tool name and reports errors", async () => {
    const mcp = createMcpServer(client());
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
    const ok = await mcp.callTool("content_accounts_authinfo", {});
    expect(ok.isError).toBeUndefined();
    const bad = await mcp.callTool("does_not_exist", {});
    expect(bad.isError).toBe(true);
    const tool = MCP_TOOLS.find((entry) => entry.path === "/{merchantId}/accounts/{accountId}");
    const invalid = await tool?.handler({ merchantId: "1" });
    expect(invalid?.isError).toBe(true);
  });
});
