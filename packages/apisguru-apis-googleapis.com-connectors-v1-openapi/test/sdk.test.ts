import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ConnectorsApiError, ConnectorsClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): ConnectorsClient {
  return new ConnectorsClient({
    baseUrl: "https://connectors.googleapis.com/",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    apiKey: extra.apiKey,
  });
}

const BASE = "https://connectors.googleapis.com";

describe("ConnectorsClient", () => {
  test("listConnections issues an authenticated GET with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { connections: [{ name: "c1" }] }));
    const client = makeClient(fetch);
    const result = await client.listConnections("projects/p1/locations/global", {
      pageSize: 5,
      filter: "displayName=tokyo",
    });
    expect(result).toEqual({ connections: [{ name: "c1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `${BASE}/v1/projects/p1/locations/global/connections?pageSize=5&filter=displayName%3Dtokyo`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createConnection sends a JSON body and returns the operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const op = await client.createConnection(
      "projects/p1/locations/global",
      { connectorVersion: "projects/p1/locations/global/providers/g/connectors/c/versions/1" },
      { connectionId: "conn-1" }
    );
    expect(op.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p1/locations/global/connections?connectionId=conn-1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      connectorVersion: "projects/p1/locations/global/providers/g/connectors/c/versions/1",
    });
  });

  test("cancelOperation posts to the verb-suffixed collection path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.cancelOperation("projects/p1/locations/global/operations/op-1", {});
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p1/locations/global/operations/op-1:cancel`);
  });

  test("getIamPolicy forwards the requested policy version as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy("projects/p1/locations/global/providers/g", {
      "options.requestedPolicyVersion": 3,
    });
    expect(policy.version).toBe(3);
    expect(calls[0]?.url).toBe(
      `${BASE}/v1/projects/p1/locations/global/providers/g:getIamPolicy?options.requestedPolicyVersion=3`
    );
  });

  test("deleteOperation tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteOperation("operations/op-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/v1/operations/op-1`);
  });

  test("falls back to the api key query parameter when no token is configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new ConnectorsClient({
      fetch,
      maxRetries: 0,
      apiKey: "key-123",
    });
    await client.listProviders("projects/p1/locations/global");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p1/locations/global/providers?key=key-123`);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { code: 503 } }) : jsonResponse(200, { providers: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listProviders("projects/p1/locations/global");
    expect(result).toEqual({ providers: [] });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { code: 429 } }, { "Retry-After": "0" })
        : jsonResponse(200, { locations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listLocations("projects/p1");
    expect(result).toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ConnectorsApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Connection not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const outcome = await client
      .listConnections("projects/p1/locations/global")
      .then(() => null)
      .catch((err: unknown) => err);
    expect(outcome instanceof ConnectorsApiError).toBe(true);
    const apiError = outcome as ConnectorsApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Connection not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ConnectorsClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/p1");
    await client.listLocations("projects/p1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new ConnectorsClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.listProviders("projects/p1")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("keeps resource-name slashes while encoding each segment", () => {
    const url = buildUrl(BASE, "/v1/{parent}/connections", { parent: "projects/p 1/locations/global" }, {
      pageSize: 10,
      pageToken: undefined,
    });
    expect(url).toBe(`${BASE}/v1/projects/p%201/locations/global/connections?pageSize=10`);
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "projects/p1/../../admin" })).toThrow();
  });

  test("rejects encoded path separators in path parameters", () => {
    expect(() => buildUrl(BASE, "/v1/{name}", { name: "projects/%2e%2e/admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "x" })).toThrow();
  });

  test("rejects CRLF header injection in query values", () => {
    const url = buildUrl(BASE, "/v1/{name}", { name: "operations/op-1" }, { filter: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("throws for a missing path parameter", () => {
    expect(() => buildUrl(BASE, "/v1/{name}", {})).toThrow("Missing required path parameter: name");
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

  test("list_connections handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { connections: [{ name: "c1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_connections", { parent: "projects/p1/locations/global" }, client);
    expect(result).toEqual({ connections: [{ name: "c1" }] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p1/locations/global/connections`);
  });

  test("create_managed_zone handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_managed_zone",
      {
        parent: "projects/p1/locations/global",
        managedZoneId: "mz-1",
        body: { dns: "example.com.", targetProject: "p1", targetVpc: "default" },
      },
      client
    );
    expect(result).toEqual({ name: "operations/op-2" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p1/locations/global/managedZones?managedZoneId=mz-1`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      dns: "example.com.",
      targetProject: "p1",
      targetVpc: "default",
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_connections");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/p1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "projects/p1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("test_iam_permissions handler forwards the permission list", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: ["connectors.connections.get"] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "test_iam_permissions",
      { resource: "projects/p1/locations/global/providers/g", body: { permissions: ["connectors.connections.get"] } },
      client
    );
    expect(result).toEqual({ permissions: ["connectors.connections.get"] });
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p1/locations/global/providers/g:testIamPermissions`);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-connectors-v1-openapi", "test"))).toBe(true);
  });
});
