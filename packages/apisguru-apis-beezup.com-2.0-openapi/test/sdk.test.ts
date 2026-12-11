import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpTools, toolName } from "../src/index";
import type { ClientOptions, McpTool } from "../src/index";

interface Captured {
  method: string;
  path: string;
  query: string;
  authorization: string | null;
  body: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("Authorization"),
        body: request.method === "GET" || request.method === "HEAD" ? "" : await request.text(),
      });
      if (url.pathname.includes("/retry-me")) {
        return new Response(JSON.stringify({ errors: [{ code: "rate", message: "slow down" }] }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }
      if (url.pathname.includes("/broken-json")) {
        return new Response("{not json", { status: 200 });
      }
      if (url.pathname.includes("/missing")) {
        return new Response(JSON.stringify({ errors: [{ code: "NotFound", message: "gone" }] }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "abc" } });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, method: request.method }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, apiKey: "test-token", baseDelayMs: 1, maxRetries: 2, ...overrides });
}

function toolFor(operationId: string): McpTool {
  const found = createMcpTools(client()).find((tool) => tool.operationId === operationId);
  if (!found) {
    throw new Error(`Missing MCP tool for ${operationId}`);
  }
  return found;
}

describe("SDK endpoint parity", () => {
  test("SDK_ENDPOINTS exposes the documented BeezUP operations", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /v2/user/customer/stores")).toBe(true);
    expect(keys.has("HEAD /orders/v3/{marketplaceTechnicalCode}/{accountId}/{beezUPOrderId}")).toBe(true);
    expect(keys.has("POST /v2/user/channelCatalogs/{channelCatalogId}/products/export")).toBe(true);
    expect(keys.has("POST /v2/public/security/login")).toBe(true);
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  });

  test("every MCP tool carries a strict Zod schema with safeParse and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name).toBe(toolName(tool.operationId));
    }
    const unique = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(unique.size).toBe(MCP_TOOLS.length);
  });
});

describe("SDK HTTP behaviour", () => {
  test("GET operation fills path parameters, query string and bearer token", async () => {
    const sdk = client();
    const result = await sdk.callOperation("GetStore", {
      pathParams: { storeId: "64f43358-63a1-47f7-97ec-0301fc39956b" },
      query: { page: 2, active: true },
    });
    expect(result).toEqual({
      ok: true,
      path: "/v2/user/customer/stores/64f43358-63a1-47f7-97ec-0301fc39956b",
      method: "GET",
    });
    const last = captured[captured.length - 1];
    expect(last?.authorization).toBe("Bearer test-token");
    expect(last?.query).toBe("?page=2&active=true");
  });

  test("POST operation sends a JSON body and path parameters are URI encoded", async () => {
    const sdk = client();
    await sdk.callOperation("Login", { body: { email: "merchant@example.com", password: "secret" } });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/v2/public/security/login");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ email: "merchant@example.com", password: "secret" });

    await sdk.callOperation("GetPublicListOfValues", { pathParams: { listName: "Order Status" } });
    expect(captured[captured.length - 1]?.path).toBe("/v2/public/lov/Order%20Status");
  });

  test("missing path parameter is rejected before any request is made", async () => {
    const sdk = client();
    const before = captured.length;
    await expect(sdk.callOperation("GetStore", {})).rejects.toThrow("Missing path parameter: storeId");
    expect(captured.length).toBe(before);
  });

  test("429 responses are retried and then surfaced as ApiError", async () => {
    const sdk = client({ baseUrl: `${baseUrl}/retry-me` });
    const before = captured.length;
    await expect(sdk.callOperation("GetStore", { pathParams: { storeId: "abc" } })).rejects.toBeInstanceOf(ApiError);
    expect(captured.length - before).toBe(3);
  });

  test("404 responses throw ApiError carrying the status and parsed body", async () => {
    const sdk = client({ baseUrl: `${baseUrl}/missing` });
    const error = await sdk
      .callOperation("GetStore", { pathParams: { storeId: "abc" } })
      .then(() => null)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ errors: [{ code: "NotFound", message: "gone" }] });
  });

  test("malformed JSON on a 2xx response is reported as ApiError", async () => {
    const sdk = client({ baseUrl: `${baseUrl}/broken-json` });
    await expect(sdk.callOperation("GetStore", { pathParams: { storeId: "abc" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("HEAD operation returns no body and buildUrl rejects unsupported protocols", async () => {
    const sdk = client();
    const result = await sdk.callOperation("HeadOrder", {
      pathParams: { marketplaceTechnicalCode: "Amazon", accountId: 1001, beezUPOrderId: "order-1" },
    });
    expect(result).toBeUndefined();
    const url = sdk.buildUrl("/v2/user/customer/stores", { page: 1, empty: "" });
    expect(url.search).toBe("?page=1");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.com" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("handler executes the SDK call and returns text content", async () => {
    const tool = toolFor("GetStores");
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      ok: true,
      path: "/v2/user/customer/stores",
      method: "GET",
    });
  });

  test("schema rejects a call without the required path parameter", async () => {
    const tool = toolFor("GetStore");
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(false);
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("storeId");
  });

  test("schema accepts path parameters and the handler forwards them", async () => {
    const tool = toolFor("DeleteStore");
    const parsed = tool.inputSchema.safeParse({ pathParams: { storeId: "store-1" } });
    expect(parsed.success).toBe(true);
    const result = await tool.handler({ pathParams: { storeId: "store-1" } });
    expect(result.isError).toBeUndefined();
    expect(captured[captured.length - 1]?.method).toBe("DELETE");
    expect(captured[captured.length - 1]?.path).toBe("/v2/user/customer/stores/store-1");
  });
});
