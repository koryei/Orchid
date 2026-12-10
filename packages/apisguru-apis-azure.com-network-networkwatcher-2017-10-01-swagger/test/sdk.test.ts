import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  encodePathParam,
  sanitizeHeaderValue,
} from "../src/index";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(
  respond: (request: RecordedRequest, attempt: number) => Response | Promise<Response>
): { fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(request);
    return respond(request, calls.length);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  throw new Error(`expected ApiError, received: ${String(error)}`);
}

function specEndpointKeys(): string[] {
  const specUrl = new URL(
    "../../../specs/valid/apisguru-apis-azure.com-network-networkwatcher-2017-10-01-swagger.json",
    import.meta.url
  );
  const doc = JSON.parse(readFileSync(specUrl, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (operations[method] !== undefined) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("matches every (METHOD, path) of the OpenAPI document, once each", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.slice().sort()).toEqual(specEndpointKeys());
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}"
    );
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
  });
});

describe("OrchidClient", () => {
  test("performs a GET with the required api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "nw1" }] }));
    const client = new OrchidClient({ token: "token-123", fetch });
    const result = await client.request<{ value: { name: string }[] }>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      { path: { subscriptionId: "sub-1" } }
    );
    expect(result.value[0]!.name).toBe("nw1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]!.url);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]!.method).toBe("GET");
    expect(calls[0]!.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]!.headers.get("Accept")).toBe("application/json");
  });

  test("fills path parameters and sends a JSON body on PATCH", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "nw1", tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    await client.request(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      {
        path: { subscriptionId: "sub-1", resourceGroupName: "rg1", networkWatcherName: "nw1" },
        query: { "api-version": "2017-10-01" },
        body: { tags: { tag1: "value1" } },
      }
    );
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]!.url).pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1"
    );
    expect(calls[0]!.method).toBe("PATCH");
    expect(calls[0]!.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]!.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_request, attempt) =>
      attempt === 1
        ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const result = await client.request<{ value: unknown[] }>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      { path: { subscriptionId: "sub-1" } }
    );
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError with status and body on 404 without retrying", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ code: "NotFound", message: "unknown" }, 404));
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const error = toApiError(
      await client
        .request(
          "GET",
          "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
          { path: { subscriptionId: "sub-1", resourceGroupName: "rg1", networkWatcherName: "missing" } }
        )
        .catch((e: unknown) => e)
    );
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ code: "NotFound", message: "unknown" });
    expect(calls).toHaveLength(1);
  });

  test("rejects traversal path parameters and CRLF headers", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {
        path: { subscriptionId: "../admin" },
      })
    ).rejects.toThrow(/Unsafe path parameter/);
    await expect(
      client.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {
        path: { subscriptionId: "sub-1" },
        headers: { "X-Test": "a\r\nB: 1" },
      })
    ).rejects.toThrow(/CRLF/);
    expect(() => sanitizeHeaderValue("ok")).not.toThrow();
    expect(encodePathParam("a b")).toBe("a%20b");
  });

  test("delegates to a sub-path base URL when configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ baseUrl: "https://api.example.test/v2", apiVersion: "2099-01-01", fetch });
    await client.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", {
      path: { subscriptionId: "sub-2" },
    });
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe("/v2/subscriptions/sub-2/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("handler calls the SDK and returns MCP text content", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [{ name: "cm1" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tool = server.tools.find((entry) => entry.name === "ConnectionMonitors_List");
    expect(tool).toBeDefined();
    const result = await tool!.handler({
      path: { subscriptionId: "sub-9", resourceGroupName: "rg1", networkWatcherName: "nw1" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]!.type).toBe("text");
    expect(JSON.parse(result.content[0]!.text)).toEqual({ value: [{ name: "cm1" }] });
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe(
      "/subscriptions/sub-9/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/connectionMonitors"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
  });

  test("handler reports missing path parameters and HTTP failures as isError", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ code: "InternalError" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const missing = await server.callTool("PacketCaptures_Get", {});
    expect(missing.isError).toBe(true);
    expect(missing.content[0]!.text).toContain("Missing required path parameter");
    const failing = await server.callTool("PacketCaptures_Get", {
      path: { subscriptionId: "s", resourceGroupName: "rg1", networkWatcherName: "nw1", packetCaptureName: "pc1" },
    });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]!.text).toContain("500");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
