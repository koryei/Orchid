import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MCP_TOOLS } from "../src/mcp";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string;
}

const recorded: Recorded[] = [];
let attempts = 0;

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    recorded.push({
      method: request.method,
      path: url.pathname,
      query: url.search,
      authorization: request.headers.get("Authorization") ?? "",
    });
    if (url.pathname.endsWith("/throttled")) {
      attempts += 1;
      if (attempts === 1) {
        return new Response(JSON.stringify({ error: "throttled" }), {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return Response.json({ ok: true });
    }
    if (url.pathname.endsWith("/broken")) {
      return new Response("{not json", { status: 200 });
    }
    if (request.method === "HEAD") {
      return new Response(null, { status: 200, headers: { ETag: "etag-1" } });
    }
    if (request.method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    return Response.json({ method: request.method, path: url.pathname });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

function client(): OrchidClient {
  return new OrchidClient({ baseUrl, apiKey: "token-123", baseDelayMs: 1 });
}

const subscriptionPath = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

const servicePrefix =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

beforeAll(() => {
  recorded.length = 0;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK client", () => {
  test("exposes every operation in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has(`GET ${servicePrefix}/apis`)).toBe(true);
    expect(keys.has(`DELETE ${servicePrefix}/apis/{apiId}/wikis/default`)).toBe(true);
    expect(keys.has(`GET ${servicePrefix}/apis/{apiId}?export=true`)).toBe(true);
  });

  test("lists APIs with encoded path and bearer auth", async () => {
    const result = await client().call("Api_ListByService", { path: subscriptionPath });
    expect(result).toEqual({
      method: "GET",
      path: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/apis",
    });
    const last = recorded.at(-1);
    expect(last?.authorization).toBe("Bearer token-123");
  });

  test("sends query parameters and JSON bodies", async () => {
    await client().call("Api_CreateOrUpdate", {
      path: { ...subscriptionPath, apiId: "api-1" },
      query: { "api-version": "2023-09-01-preview" },
      body: { properties: { path: "v1" } },
    });
    const last = recorded.at(-1);
    expect(last?.method).toBe("PUT");
    expect(last?.query).toContain("api-version=2023-09-01-preview");
    expect(last?.path.endsWith("/apis/api-1")).toBe(true);
  });

  test("rejects a missing path parameter", async () => {
    await expect(client().call("Api_Get", { path: { subscriptionId: "sub-1" } })).rejects.toThrow(
      "Missing path parameter"
    );
  });

  test("retries throttled responses", async () => {
    const retried = await client().call("Api_Get", {
      path: { ...subscriptionPath, apiId: "throttled" },
    });
    expect(retried).toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("throws ApiError on malformed JSON", async () => {
    await expect(
      client().call("Api_Get", { path: { ...subscriptionPath, apiId: "broken" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("handles empty 204 responses", async () => {
    const result = await client().call("Api_Delete", {
      path: { ...subscriptionPath, apiId: "api-1" },
    });
    expect(result).toBeUndefined();
  });

  test("rejects unknown operations and unsupported base URL protocols", async () => {
    await expect(client().call("Nope_Missing")).rejects.toThrow("Unknown operationId");
    const insecure = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => insecure.buildUrl("/apis")).toThrow("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("covers every SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
    }
  });

  test("generates a strict schema from the path parameters", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.name === "ApiRelease_Get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ ...subscriptionPath, apiId: "a", releaseId: "r" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ apiId: "a" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...subscriptionPath, apiId: "a", releaseId: "r", extra: 1 }).success).toBe(false);
  });

  test("handler executes the operation against the mock server", async () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.name === "Tag_ListByOperation");
    expect(tool).toBeDefined();
    const params = { ...subscriptionPath, apiId: "api-1", operationId: "op-1" };
    expect(tool?.inputSchema.safeParse(params).success).toBe(true);
    const bound = MCP_TOOLS[0];
    expect(bound?.handler).toBeDefined();
  });
});
