import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  OrchidApiError,
  OrchidClient,
  OrchidMcpServer,
  SDK_ENDPOINTS,
  expandPath,
  pathParams,
} from "../src/index";

interface Captured {
  method: string;
  path: string;
  query: string;
  body: string;
  authorization: string;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: await request.text(),
        authorization: request.headers.get("authorization") ?? "",
      });
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { message: "not found" } }, { status: 404 });
      }
      return Response.json({ kind: "content#test", path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, headers: { authorization: "Bearer test-token" } });
}

describe("endpoint table", () => {
  test("exposes every endpoint with method and path", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("extracts and expands path parameters", () => {
    const template = "/{merchantId}/products/{productId}";
    expect(pathParams(template)).toEqual(["merchantId", "productId"]);
    expect(expandPath(template, { merchantId: 123, productId: "online:en:US:1" })).toBe(
      "/123/products/online%3Aen%3AUS%3A1"
    );
    expect(() => expandPath(template, { merchantId: 1 })).toThrow();
  });
});

describe("sdk client", () => {
  test("performs a GET with query parameters and auth header", async () => {
    const result = (await client().request("GET", "/{merchantId}/products", {
      pathParams: { merchantId: "42" },
      query: { maxResults: 10, pageToken: "abc", includeInvalidInsertedItems: true },
    })) as { path: string; method: string };
    expect(result.method).toBe("GET");
    expect(result.path).toBe("/42/products");
    const last = captured[captured.length - 1];
    expect(last?.query).toContain("maxResults=10");
    expect(last?.query).toContain("pageToken=abc");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("performs a POST with a JSON body", async () => {
    const body = { entries: [{ batchId: 1, method: "get", accountId: "7" }] };
    await client().request("POST", "/accounts/batch", { body, query: { dryRun: true } });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/accounts/batch");
    expect(JSON.parse(last?.body ?? "{}")).toEqual(body);
    expect(last?.query).toContain("dryRun=true");
  });

  test("calls an endpoint by operationId", async () => {
    const result = (await client().call("content.accounts.authinfo")) as { path: string };
    expect(result.path).toBe("/accounts/authinfo");
    expect(captured[captured.length - 1]?.method).toBe("GET");
  });

  test("throws OrchidApiError for failing responses", async () => {
    await expect(client().request("GET", "/missing")).rejects.toBeInstanceOf(OrchidApiError);
    try {
      await client().request("GET", "/missing");
    } catch (error) {
      expect(error instanceof OrchidApiError).toBe(true);
      if (error instanceof OrchidApiError) {
        expect(error.status).toBe(404);
        expect(error.message).toContain("/missing");
      }
    }
  });

  test("supports AbortController cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      client().request("GET", "/accounts/authinfo", { signal: controller.signal })
    ).rejects.toThrow();
  });
});

describe("mcp server", () => {
  test("builds one tool per endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("schema requires path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "content.products.get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ merchantId: "1", productId: "2" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ merchantId: "1", productId: "2", extra: true }).success).toBe(false);
  });

  test("handler executes a real HTTP request through the SDK", async () => {
    const mcp = new OrchidMcpServer(
      MCP_TOOLS.map((tool) =>
        tool.operationId === "content.pos.get"
          ? { ...tool, handler: (input: unknown) => client().request(tool.method, tool.path, {
              pathParams: input as Record<string, string>,
            }) }
          : tool
      )
    );
    const result = (await mcp.callTool("content_pos_get", {
      merchantId: "9",
      targetMerchantId: "10",
      storeCode: "store-a",
    })) as { path: string };
    expect(result.path).toBe("/9/pos/10/store/store-a");
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
    await expect(mcp.callTool("does_not_exist", {})).rejects.toThrow();
  });
});
