import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, ServiceManagementClient, ServiceManagementError, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ServiceManagementClient {
  return new ServiceManagementClient({
    baseUrl: "https://servicemanagement.googleapis.com",
    accessToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const ROOT = "https://servicemanagement.googleapis.com";

describe("ServiceManagementClient", () => {
  test("listOperations issues a bearer-authenticated GET with query filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [{ name: "operations/1" }] }));
    const client = makeClient(fetch);
    const page = await client.listOperations({ filter: "serviceName=example.googleapis.com", pageSize: 10 });
    expect(page.operations).toEqual([{ name: "operations/1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/operations?filter=serviceName%3Dexample.googleapis.com&pageSize=10`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getOperation interpolates a multi-segment operation name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/abc", done: true }));
    const client = makeClient(fetch);
    const op = await client.getOperation("operations/abc");
    expect(op.done).toBe(true);
    expect(calls[0]?.url).toBe(`${ROOT}/v1/operations/abc`);
  });

  test("createService sends a JSON body and returns the long-running operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/create-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createService({ serviceName: "example.googleapis.com" });
    expect(op.name).toBe("operations/create-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ serviceName: "example.googleapis.com" });
  });

  test("getConfig forwards configId and view as query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "example.googleapis.com", title: "Example" }));
    const client = makeClient(fetch);
    const config = await client.getConfig("example.googleapis.com", { configId: "cfg-1", view: "FULL" });
    expect(config.title).toBe("Example");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/services/example.googleapis.com/config?configId=cfg-1&view=FULL`);
  });

  test("getServiceConfig interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "cfg-2" }));
    const client = makeClient(fetch);
    const config = await client.getServiceConfig("example.googleapis.com", "cfg-2");
    expect(config.id).toBe("cfg-2");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/services/example.googleapis.com/configs/cfg-2`);
  });

  test("undeleteService keeps the custom verb in the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/undelete-1" }));
    const client = makeClient(fetch);
    await client.undeleteService("example.googleapis.com");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/services/example.googleapis.com:undelete`);
  });

  test("deleteService accepts a 200 response with an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteService("example.googleapis.com")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/services/example.googleapis.com`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { services: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listServices();
    expect(page.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0.001" })
        : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const page = await client.listOperations();
    expect(page.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ServiceManagementError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Service not found", status: "NOT_FOUND" } }));
    const client = makeClient(fetch);
    const err = await client.getService("missing.googleapis.com").catch((caught: unknown) => caught);
    expect(err instanceof ServiceManagementError).toBe(true);
    const apiError = err as ServiceManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Service not found");
  });

  test("refreshes the access token through getAccessToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ServiceManagementClient({
      fetch,
      maxRetries: 0,
      getAccessToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getOperation("operations/1");
    await client.getOperation("operations/1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("testIamPermissions posts the permission list to the resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["servicemanagement.services.get"] }));
    const client = makeClient(fetch);
    const result = await client.testIamPermissions("projects/123", { permissions: ["servicemanagement.services.get"] });
    expect(result.permissions).toEqual(["servicemanagement.services.get"]);
    expect(calls[0]?.url).toBe(`${ROOT}/v1/projects/123:testIamPermissions`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ permissions: ["servicemanagement.services.get"] });
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(`${ROOT}/`, "/v1/services/{serviceName}", { serviceName: "my service" }, { pageSize: 5, pageToken: undefined });
    expect(url).toBe(`${ROOT}/v1/services/my%20service?pageSize=5`);
  });

  test("preserves slashes inside multi-segment resource names", () => {
    const url = buildUrl(ROOT, "/v1/{name}", { name: "services/a.googleapis.com/configs/1" });
    expect(url).toBe(`${ROOT}/v1/services/a.googleapis.com/configs/1`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(ROOT, "/v1/services/{serviceName}", { serviceName: "../admin" })).toThrow();
    expect(() => buildUrl(ROOT, "/v1/services/{serviceName}", { serviceName: "a/../../b" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/services")).toThrow();
  });

  test("escapes CR/LF in query values instead of injecting headers", () => {
    const url = buildUrl(ROOT, "/v1/services", undefined, { fields: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(url).toContain("X-Injected");
  });

  test("refuses pre-encoded percent escapes", () => {
    expect(() => buildUrl(ROOT, "/v1/{name}", { name: "operations/%2e%2e" })).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("operations_list handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [{ name: "operations/9" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("operations_list", { pageSize: 1 }, client);
    expect(result).toEqual({ operations: [{ name: "operations/9" }] });
    expect(calls[0]?.url).toBe(`${ROOT}/v1/operations?pageSize=1`);
  });

  test("services_configs_create validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "example.googleapis.com", id: "cfg-3" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "services_configs_create",
      { serviceName: "example.googleapis.com", body: { title: "Example" } },
      client
    );
    expect(result).toEqual({ name: "example.googleapis.com", id: "cfg-3" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${ROOT}/v1/services/example.googleapis.com/configs`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ title: "Example" });
  });

  test("consumers_set_iam_policy posts the policy document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, etag: "abc" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "consumers_set_iam_policy",
      { resource: "services/example.googleapis.com", body: { policy: { version: 3, bindings: [] } } },
      client
    );
    expect(result).toEqual({ version: 3, etag: "abc" });
    expect(calls[0]?.url).toBe(`${ROOT}/v1/services/example.googleapis.com:setIamPolicy`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ policy: { version: 3, bindings: [] } });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("services_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ serviceName: "a.googleapis.com", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ serviceName: "a.googleapis.com", view: "FULL" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ serviceName: "a.googleapis.com" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("services_generate_config_report requires newConfig", () => {
    const tool = MCP_TOOLS_BY_NAME.get("services_generate_config_report");
    expect(tool?.inputSchema.safeParse({ body: {} }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { newConfig: { name: "a.googleapis.com" } } }).success).toBe(true);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "DELETE"]).toContain(ep.method);
    }
  });

  test("covers every operation of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    expect(SDK_ENDPOINTS.filter((ep) => ep.method === "GET")).toHaveLength(9);
    expect(SDK_ENDPOINTS.filter((ep) => ep.method === "POST")).toHaveLength(9);
    expect(SDK_ENDPOINTS.filter((ep) => ep.method === "DELETE")).toHaveLength(1);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-servicemanagement-v1-openapi", "test"))).toBe(true);
  });
});
