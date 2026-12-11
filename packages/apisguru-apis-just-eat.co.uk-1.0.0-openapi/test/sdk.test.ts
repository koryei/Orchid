import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpTools, schemaForEndpoint } from "../src/mcp";
import { ENDPOINT_TABLE } from "../src/endpoints/index";

interface RecordedRequest {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

function startMockServer(): {
  url: string;
  requests: RecordedRequest[];
  stop: () => void;
} {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname === "/delivery/pools" && request.method === "GET") {
        if (url.searchParams.get("fail") === "1") {
          return new Response(JSON.stringify({ faultId: "pool-fault" }), { status: 404 });
        }
        return Response.json({ poolA: { name: "Toronto - East", restaurants: [789] } });
      }
      if (url.pathname === "/orders") {
        return new Response(JSON.stringify({ OrderId: "order-123" }), {
          status: 201,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/boom") {
        return new Response(JSON.stringify({ faultId: "abc" }), { status: 404 });
      }
      return new Response(null, { status: 204 });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
}

describe("Just Eat SDK", () => {
  test("exposes 100% of the OpenAPI endpoints as a table-driven manifest", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(ENDPOINT_TABLE.length);
    expect(keys.has("GET /delivery/pools")).toBe(true);
    expect(keys.has("PUT /orders/{orderId}/accept")).toBe(true);
    expect(keys.has("POST /restaurants/{tenant}/{restaurantId}/customerclaims/{id}/restaurantresponse")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("GET request reaches the mock server with bearer auth", async () => {
    const mock = startMockServer();
    try {
      const client = createClient({ baseUrl: mock.url, token: "secret-token" });
      const payload = await client.request<{ poolA: { name: string } }>("GET", "/delivery/pools");
      expect(payload.poolA.name).toBe("Toronto - East");
      expect(mock.requests).toHaveLength(1);
      expect(mock.requests[0]?.method).toBe("GET");
      expect(mock.requests[0]?.path).toBe("/delivery/pools");
      expect(mock.requests[0]?.authorization).toBe("Bearer secret-token");
    } finally {
      mock.stop();
    }
  });

  test("POST serialises the JSON body and encodes path parameters", async () => {
    const mock = startMockServer();
    try {
      const client = new OrchidClient({ baseUrl: mock.url });
      const created = await client.request<{ OrderId: string }>("POST", "/orders", {}, {
        body: { OrderReference: "REF 1" },
        query: { limit: 5, flag: true, skipped: undefined },
      });
      expect(created.OrderId).toBe("order-123");
      expect(mock.requests[0]?.method).toBe("POST");
      expect(mock.requests[0]?.contentType).toBe("application/json");
      expect(mock.requests[0]?.body).toBe(JSON.stringify({ OrderReference: "REF 1" }));
      expect(mock.requests[0]?.search).toBe("?limit=5&flag=true");

      const url = client.buildUrl("/restaurants/{tenant}/{restaurantId}/catalogue", {
        tenant: "uk",
        restaurantId: "12 34",
      });
      expect(url.pathname).toBe("/restaurants/uk/12%2034/catalogue");
    } finally {
      mock.stop();
    }
  });

  test("non-2xx responses raise ApiError with status and parsed body", async () => {
    const mock = startMockServer();
    try {
      const client = createClient({ baseUrl: mock.url, maxRetries: 0 });
      await expect(client.request("GET", "/boom")).rejects.toBeInstanceOf(ApiError);
      try {
        await client.request("GET", "/boom");
        throw new Error("expected the request to fail");
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        const apiError = error as ApiError;
        expect(apiError.status).toBe(404);
        expect(apiError.body).toEqual({ faultId: "abc" });
      }
    } finally {
      mock.stop();
    }
  });

  test("missing path parameters and unsupported protocols are rejected before any request", () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:1" });
    expect(() => client.buildUrl("/orders/{orderId}/accept", {})).toThrow("Missing path parameter: orderId");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.com" });
    expect(() => insecure.buildUrl("/delivery/pools")).toThrow("Unsupported protocol");
    expect(client.pathParameters("/consumers/{tenant}/me/communication-preferences/{type}")).toEqual([
      "tenant",
      "type",
    ]);
  });
});

describe("Just Eat MCP server", () => {
  test("every endpoint is an MCP tool with a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(`${tool.method} ${tool.path}`).toBeTruthy();
    }
  });

  test("schemas require the path parameters of their endpoint", () => {
    const schema = schemaForEndpoint("/restaurants/{tenant}/{restaurantId}/menu");
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ pathParams: { tenant: "uk", restaurantId: "1234" } }).success).toBe(true);
    expect(schema.safeParse({ pathParams: { tenant: "uk" } }).success).toBe(false);
    expect(schema.safeParse({ pathParams: { tenant: "uk", restaurantId: "1" }, unknownField: 1 }).success).toBe(false);
  });

  test("tool handler performs the underlying HTTP call", async () => {
    const mock = startMockServer();
    try {
      const tools = createMcpTools(new OrchidClient({ baseUrl: mock.url, token: "tkn" }));
      const tool = tools.find((entry) => entry.path === "/delivery/pools" && entry.method === "GET");
      expect(tool).toBeDefined();
      const result = await tool?.handler({});
      expect(result?.isError).toBeUndefined();
      expect(result?.content[0]?.text).toContain("Toronto - East");
      expect(mock.requests[0]?.path).toBe("/delivery/pools");
      expect(mock.requests[0]?.authorization).toBe("Bearer tkn");

      const invalid = await tool?.handler({ unknownField: 1 });
      expect(invalid?.isError).toBe(true);
    } finally {
      mock.stop();
    }
  });

  test("tool handler reports API failures as MCP error content", async () => {
    const mock = startMockServer();
    try {
      const tools = createMcpTools(new OrchidClient({ baseUrl: mock.url, maxRetries: 0 }));
      const tool = tools.find((entry) => entry.path === "/delivery/pools" && entry.method === "GET");
      expect(tool).toBeDefined();
      const result = await tool?.handler({ query: { fail: 1 } });
      expect(result?.isError).toBe(true);
      expect(result?.content[0]?.text).toContain("404");
    } finally {
      mock.stop();
    }
  });
});
