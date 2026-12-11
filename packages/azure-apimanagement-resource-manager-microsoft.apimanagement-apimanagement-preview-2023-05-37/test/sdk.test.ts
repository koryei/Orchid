import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import {
  ApiManagementClient,
  ApiManagementError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  ifMatch: string | null;
  authorization: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: Server<undefined>;
let baseUrl = "";

const GATEWAY_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/gateways/gw-1";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        ifMatch: request.headers.get("if-match"),
        authorization: request.headers.get("authorization"),
        body,
      });

      if (url.pathname.endsWith("/listKeys")) {
        return Response.json({ primary: "primary-key", secondary: "secondary-key" }, { headers: { etag: "\"k1\"" } });
      }
      if (url.pathname.endsWith("/generateToken")) {
        return Response.json({ value: "shared-access-token" });
      }
      if (url.pathname.endsWith("/apis")) {
        return Response.json({ value: [{ name: "echo-api" }], nextLink: "https://next.example/apis?page=2" });
      }
      if (url.pathname.endsWith("/hostnameConfigurations")) {
        return Response.json({ value: [] });
      }
      if (request.method === "PUT" || request.method === "PATCH") {
        return Response.json(
          { name: "gw-1", properties: JSON.parse(body || "{}") },
          { status: request.method === "PUT" ? 201 : 200, headers: { etag: "\"v2\"" } },
        );
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { etag: "\"v1\"" } });
      }
      return Response.json({ name: "gw-1", location: "westus" }, { headers: { etag: "\"v1\"" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function newClient(): ApiManagementClient {
  return new ApiManagementClient({ baseUrl, token: "test-token", maxRetries: 1, retryBaseDelayMs: 1 });
}

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers every operation with unique operationIds", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.method === "HEAD")).toBe(true);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.method === "PATCH")).toBe(true);
  });

  test("getGateway interpolates path parameters, sends api-version and auth", async () => {
    recorded.length = 0;
    const client = newClient();
    const response = await client.getGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      gatewayId: "gw-1",
    });
    expect(response.status).toBe(200);
    expect(response.etag).toBe("\"v1\"");
    expect(response.data["name"]).toBe("gw-1");
    const call = recorded[0];
    expect(call?.path).toBe(GATEWAY_PATH);
    expect(call?.query).toContain("api-version=2023-05-01-preview");
    expect(call?.authorization).toBe("Bearer test-token");
  });

  test("createOrUpdateGateway sends JSON body and If-Match header", async () => {
    recorded.length = 0;
    const client = newClient();
    const response = await client.createOrUpdateGateway(
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", gatewayId: "gw-1" },
      { properties: { description: "edge gateway" } },
      { "if-match": "*" },
    );
    expect(response.status).toBe(201);
    expect(response.etag).toBe("\"v2\"");
    const call = recorded[0];
    expect(call?.method).toBe("PUT");
    expect(call?.ifMatch).toBe("*");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { description: "edge gateway" } });
  });

  test("listGatewayApis exposes nextLink and passes $filter through", async () => {
    recorded.length = 0;
    const client = newClient();
    const response = await client.listGatewayApis(
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", gatewayId: "gw-1" },
      { $filter: "name eq 'echo-api'", $top: 10 },
    );
    expect(response.nextLink).toBe("https://next.example/apis?page=2");
    const query = new URLSearchParams(recorded[0]?.query ?? "");
    expect(query.get("$filter")).toBe("name eq 'echo-api'");
    expect(query.get("$top")).toBe("10");
  });

  test("retries a 429 and honours Retry-After", async () => {
    let hits = 0;
    const retryServer = Bun.serve({
      port: 0,
      fetch() {
        hits += 1;
        if (hits === 1) {
          return new Response("slow down", { status: 429, headers: { "retry-after": "0" } });
        }
        return Response.json({ ok: true });
      },
    });
    try {
      const client = new ApiManagementClient({
        baseUrl: `http://127.0.0.1:${retryServer.port}`,
        maxRetries: 2,
        retryBaseDelayMs: 1,
      });
      const response = await client.request("GET", "/ping");
      expect(response.status).toBe(200);
      expect(hits).toBe(2);
    } finally {
      retryServer.stop(true);
    }
  });

  test("throws ApiManagementError on a non-retryable failure", async () => {
    const failing = Bun.serve({ port: 0, fetch: () => Response.json({ error: "forbidden" }, { status: 403 }) });
    try {
      const client = new ApiManagementClient({ baseUrl: `http://127.0.0.1:${failing.port}` });
      await expect(client.request("GET", "/nope")).rejects.toBeInstanceOf(ApiManagementError);
    } finally {
      failing.stop(true);
    }
  });

  test("call() dispatches by operationId and rejects unknown ids", async () => {
    recorded.length = 0;
    const client = newClient();
    const response = await client.call<Record<string, unknown>>("Gateway_ListKeys", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", gatewayId: "gw-1" },
    });
    expect(response.data["primary"]).toBe("primary-key");
    expect(recorded[0]?.method).toBe("POST");
    await expect(client.call("Gateway_Missing")).rejects.toThrow(/unknown operationId/);
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes a Zod schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ pathParams: {} }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ pathParams: { gatewayId: ["bad"] } }).success).toBe(false);
    }
  });

  test("callTool runs the handler through the SDK client", async () => {
    recorded.length = 0;
    const mcp = createMcpServer(newClient());
    const result = await mcp.callTool("Gateway_GenerateToken", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1", gatewayId: "gw-1" },
      body: { keyType: "primary", expiry: "2026-01-01T00:00:00Z" },
    });
    expect(result.tool).toBe("Gateway_GenerateToken");
    expect(result.data).toEqual({ value: "shared-access-token" });
    expect(recorded[0]?.path).toBe(`${GATEWAY_PATH}/generateToken`);
    expect(recorded[0]?.method).toBe("POST");
  });

  test("callTool rejects unknown tools and invalid input", async () => {
    const mcp = createMcpServer(newClient());
    await expect(mcp.callTool("Gateway_Nope", { pathParams: {} })).rejects.toThrow(/unknown MCP tool/);
    await expect(mcp.callTool("Gateway_Get", { pathParams: 5 })).rejects.toThrow(/invalid input/);
  });
});
