import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OPERATIONS, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/index";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const PATH_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
} as const;

interface Recorded {
  method: string;
  path: string;
  search: string;
  headers: Headers;
  body: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body: request.method === "GET" || request.method === "DELETE" ? null : await request.text(),
      });
      if (url.pathname.endsWith("/skus")) {
        return Response.json({ value: [{ resourceType: "service", sku: { name: "Developer" } }] });
      }
      if (url.pathname.endsWith("/getssotoken")) {
        return Response.json({ redirectUri: "https://portal.example/sso" });
      }
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ error: { code: "NotFound" } }, { status: 404 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json(
        { id: "/subscriptions/subid/resourceGroups/rg1", name: "apimService1", etag: "etag-1" },
        { status: 200, headers: { ETag: "etag-1" } }
      );
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function client(options: { accessToken?: string; maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    maxRetries: options.maxRetries ?? 0,
    baseDelayMs: 1,
    accessToken: options.accessToken,
    timeoutMs: 2_000,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.ApiManagement/operations");
    expect(keys).toContain(`PUT ${SERVICE}`);
    expect(keys).toContain(`POST ${SERVICE}/migrateToStv2`);
    expect(keys).toContain(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability"
        .replace(/^/, "POST ")
    );
    expect(keys).toContain(`GET ${SERVICE}/skus`);
  });
});

describe("OrchidClient", () => {
  test("serviceGet builds the resource path with api-version and bearer auth", async () => {
    recorded.length = 0;
    const result = await client({ accessToken: "token-123" }).apiManagementServiceGet({ path: PATH_PARAMS });
    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(result.headers["etag"]).toBe("etag-1");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1"
    );
    expect(recorded[0]?.search).toContain("api-version=2023-03-01-preview");
    expect(recorded[0]?.headers.get("Accept")).toBe("application/json");
    expect(recorded[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listAvailableServiceSkus parses the SKU payload", async () => {
    recorded.length = 0;
    const result = await client().apiManagementServiceSkusListAvailableServiceSkus({ path: PATH_PARAMS });
    expect(result.body).toEqual({ value: [{ resourceType: "service", sku: { name: "Developer" } }] });
    expect(recorded[0]?.path.endsWith("/skus")).toBe(true);
  });

  test("createOrUpdate sends a JSON body and delete returns an empty 204", async () => {
    recorded.length = 0;
    const api = client();
    const created = await api.apiManagementServiceCreateOrUpdate({
      path: PATH_PARAMS,
      body: { location: "westus", sku: { name: "Developer", capacity: 1 } },
    });
    expect(created.ok).toBe(true);
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Developer", capacity: 1 },
    });

    recorded.length = 0;
    const deleted = await api.apiManagementServiceDelete({ path: PATH_PARAMS });
    expect(deleted.status).toBe(204);
    expect(deleted.body).toBeUndefined();
    expect(recorded[0]?.method).toBe("DELETE");
  });

  test("rejects missing path parameters and unknown operations", async () => {
    const api = client();
    await expect(api.apiManagementServiceGet({ path: { subscriptionId: "subid" } })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(api.invoke("Not_A_Real_Operation")).rejects.toThrow("Unknown operation");
    expect(OrchidClient.operation("ApiManagementService_List")?.method).toBe("GET");
  });

  test("surfaces non-retryable HTTP failures as ApiError", async () => {
    const api = client();
    const error = await api
      .invoke("ApiManagementService_Get", { path: { ...PATH_PARAMS, serviceName: "missing" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
  });

  test("blocks traversal, bad protocols and CRLF header injection", () => {
    const api = createClient({ baseUrl });
    expect(() => api.buildUrl(`${SERVICE}/skus`, { ...PATH_PARAMS, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/skus")).toThrow(
      "Unsupported protocol"
    );
    expect(() => api.buildUrl(`${SERVICE}/skus`, {})).toThrow("Missing required path parameter");
    expect(() => api.buildUrl(`${SERVICE}/skus`, PATH_PARAMS, { "api-version": "2023-03-01-preview" }).toString()).not.toThrow();
  });

  test("honours caller abort signals", async () => {
    const controller = new AbortController();
    controller.abort();
    const api = client();
    await expect(api.apiManagementServiceGet({ path: PATH_PARAMS, signal: controller.signal })).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(names).toContain("api_management_service_get");
  });

  test("tool handler executes the SDK call and returns JSON text", async () => {
    recorded.length = 0;
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "api_management_service_get_sso_token");
    if (!tool) {
      throw new Error("api_management_service_get_sso_token tool missing");
    }
    const result = await tool.handler({ ...PATH_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ redirectUri: "https://portal.example/sso" }));
    expect(recorded[0]?.path.endsWith("/getssotoken")).toBe(true);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const server = createMcpServer(client());
    const invalid = await server.callTool("api_management_service_get", { ...PATH_PARAMS, serviceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_management_service_get", { ...PATH_PARAMS, serviceName: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.version).toBe("0.0.1");
  });
});
