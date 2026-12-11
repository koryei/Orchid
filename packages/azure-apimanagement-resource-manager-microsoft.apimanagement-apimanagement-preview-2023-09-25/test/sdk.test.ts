import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SVC = "svc-orchid";
const BACKEND = "backend-1";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const text = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        headers: request.headers,
        body: text,
      });
      const segments = url.pathname.split("/");
      const isBackendItem = segments[segments.length - 2] === "backends";
      const isReconnect = segments[segments.length - 1] === "reconnect";

      if (segments[segments.length - 1] === "backends" && request.method === "GET") {
        if (url.searchParams.get("api-version") !== "2023-09-01-preview") {
          return jsonResponse({ error: { message: "bad api-version" } }, 400);
        }
        return jsonResponse({ value: [{ name: BACKEND, type: "Microsoft.ApiManagement/service/backends" }], count: 1 });
      }
      if (isBackendItem && request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } });
      }
      if (isBackendItem && request.method === "GET") {
        return jsonResponse({ name: BACKEND, properties: { url: "https://upstream.test" } });
      }
      if (isBackendItem && request.method === "PUT") {
        return jsonResponse({ name: BACKEND, properties: JSON.parse(text || "{}") }, 200);
      }
      if (isBackendItem && request.method === "PATCH") {
        if (request.headers.get("If-Match") !== "\"etag-1\"") {
          return jsonResponse({ error: { message: "precondition failed" } }, 412);
        }
        return jsonResponse({ name: BACKEND, properties: JSON.parse(text || "{}") });
      }
      if (isBackendItem && request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (isReconnect && request.method === "POST") {
        return new Response(null, { status: 202 });
      }
      return jsonResponse({ error: { message: `unmatched ${request.method} ${url.pathname}` } }, 404);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(extra: { maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({ baseUrl, accessToken: "test-token", ...extra });
}

describe("SDK endpoint manifest", () => {
  test("covers all seven OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path.split("/backends")[1] ?? ""}`)).toEqual([
      "GET ",
      "HEAD /{backendId}",
      "GET /{backendId}",
      "PUT /{backendId}",
      "PATCH /{backendId}",
      "DELETE /{backendId}",
      "POST /{backendId}/reconnect",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Backend_"))).toBe(true);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("backendListByService sends api-version and forwards OData filters", async () => {
    recorded.length = 0;
    const result = await client().backendListByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      $filter: "name eq 'backend-1'",
      $top: 10,
      $skip: 0,
    });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe(BACKEND);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/backends`);
    expect(call?.query.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.query.get("$filter")).toBe("name eq 'backend-1'");
    expect(call?.query.get("$top")).toBe("10");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("backendGetEntityTag returns the ETag header", async () => {
    const response = await client().backendGetEntityTag({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      backendId: BACKEND,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("ETag")).toBe("\"etag-1\"");
  });

  test("backendGet decodes the backend contract", async () => {
    const backend = await client().backendGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      backendId: BACKEND,
    });
    expect(backend.name).toBe(BACKEND);
    expect(backend.properties?.url).toBe("https://upstream.test");
  });

  test("backendCreateOrUpdate serializes the body and honours If-Match", async () => {
    recorded.length = 0;
    const created = await client().backendCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, backendId: BACKEND },
      { properties: { url: "https://upstream.test" } },
      { ifMatch: "\"etag-1\"" }
    );
    expect(created.name).toBe(BACKEND);
    const call = recorded[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ properties: { url: "https://upstream.test" } });
  });

  test("backendUpdate surfaces ApiError on a 412 precondition failure", async () => {
    const error = await client()
      .backendUpdate(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, backendId: BACKEND },
        { properties: { url: "https://other.test" } },
        { ifMatch: "\"stale\"" }
      )
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(412);
    }
  });

  test("backendDelete and backendReconnect resolve on 204/202", async () => {
    const c = client();
    await expect(
      c.backendDelete(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, backendId: BACKEND },
        { ifMatch: "\"etag-1\"" }
      )
    ).resolves.toBeUndefined();
    await expect(
      c.backendReconnect(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, backendId: BACKEND },
        { properties: { after: "PT2M" } }
      )
    ).resolves.toBeUndefined();
  });

  test("retries 503 responses before failing", async () => {
    const retrying = new OrchidClient({
      baseUrl,
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: async () => jsonResponse({ error: { message: "unavailable" } }, 503),
    });
    const error = await retrying
      .backendGet({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, backendId: BACKEND })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
  });

  test("rejects path traversal in path parameters", async () => {
    await expect(
      client().backendGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        backendId: "../../secrets",
      })
    ).rejects.toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_get handler executes the SDK call", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "backend_get");
    if (!tool) {
      throw new Error("backend_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      backendId: BACKEND,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(BACKEND);
  });

  test("backend_list_by_service validates input and returns the collection", async () => {
    const server2 = createMcpServer(client());
    const invalid = await server2.callTool("backend_list_by_service", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server2.callTool("backend_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").count).toBe(1);
  });

  test("backend_delete handler reports success and unknown tools error", async () => {
    const server2 = createMcpServer(client());
    const deleted = await server2.callTool("backend_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      backendId: BACKEND,
      ifMatch: "\"etag-1\"",
    });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    const unknown = await server2.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(server2.listTools()).toHaveLength(7);
  });
});
