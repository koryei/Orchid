import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, XeroIdentityClient, XeroIdentityError, buildUrl } from "../src/client";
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
  return { fetch: fetchImpl as unknown as typeof globalThis.fetch, calls };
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
): XeroIdentityClient {
  return new XeroIdentityClient({
    baseUrl: "https://api.xero.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("XeroIdentityClient", () => {
  test("getConnections issues a bearer-authenticated GET on /Connections", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, [{ id: "conn-1", tenantId: "tenant-1", tenantName: "Demo Company (NZ)" }])
    );
    const client = makeClient(fetch);
    const connections = await client.getConnections();
    expect(connections).toHaveLength(1);
    expect(connections[0]?.tenantName).toBe("Demo Company (NZ)");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.xero.com/Connections");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getConnections forwards the authEventId query filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await client.getConnections("00000000-0000-0000-0000-000000000000");
    expect(calls[0]?.url).toBe(
      "https://api.xero.com/Connections?authEventId=00000000-0000-0000-0000-000000000000"
    );
  });

  test("deleteConnection interpolates the id and accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteConnection("conn-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.xero.com/Connections/conn-1");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, [{ id: "conn-1" }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const connections = await client.getConnections();
    expect(connections).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, [{ id: "conn-1" }])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const connections = await client.getConnections();
    expect(connections).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a XeroIdentityError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Resource not found" }));
    const client = makeClient(fetch);
    const err = await client.deleteConnection("missing").catch((caught: unknown) => caught);
    expect(err instanceof XeroIdentityError).toBe(true);
    const apiError = err as XeroIdentityError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Resource not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    let counter = 0;
    const client = new XeroIdentityClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getConnections();
    await client.getConnections();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof globalThis.fetch;
    const client = new XeroIdentityClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getConnections()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.xero.com", "/Connections/{id}", { id: "conn 1" }, { limit: 10, cursor: undefined });
    expect(url).toBe("https://api.xero.com/Connections/conn%201?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.xero.com", "/Connections/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/Connections")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.xero.com", "/Connections/{id}")).toThrow("Missing required path parameter: id");
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.xero.com", "/Connections", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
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

  test("get_connections handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ id: "conn-1" }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_connections", {}, client);
    expect(result).toEqual([{ id: "conn-1" }]);
    expect(calls[0]?.url).toBe("https://api.xero.com/Connections");
  });

  test("delete_connection handler forwards the connection id", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool("delete_connection", { id: "conn-7" }, client);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.xero.com/Connections/conn-7");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("delete_connection");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "conn-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "conn-1" }).success).toBe(true);
  });

  test("get_connections rejects a non-uuid authEventId", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_connections");
    expect(tool?.inputSchema.safeParse({ authEventId: "not-a-uuid" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ authEventId: "00000000-0000-0000-0000-000000000000" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-xero.com-xero-identity-2.9.4-openapi", "test"))).toBe(true);
  });
});
