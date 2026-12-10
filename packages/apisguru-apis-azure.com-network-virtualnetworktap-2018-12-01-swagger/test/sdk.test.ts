import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  SDK_ENDPOINTS,
  VirtualNetworkTapApiError,
  VirtualNetworkTapClient,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
  signal: AbortSignal | null | undefined;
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
      signal: init?.signal,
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
): VirtualNetworkTapClient {
  return new VirtualNetworkTapClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const TAP_PATH =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkTaps/test-vtap";

const sampleTap = {
  etag: "etag",
  id: "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkTaps/test-vtap",
  location: "centraluseuap",
  name: "test-vtap",
  properties: { destinationPort: 4789, provisioningState: "Succeeded" },
  type: "Microsoft.Network/virtualNetworkTaps",
};

describe("VirtualNetworkTapClient", () => {
  test("listAll issues an authenticated GET with the api-version query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [sampleTap] }));
    const client = makeClient(fetch);
    const result = await client.listAll({ subscriptionId: "sub-1" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworkTaps?api-version=2018-12-01"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listByResourceGroup interpolates the resource group segment", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [], nextLink: "https://management.azure.com/next" })
    );
    const client = makeClient(fetch);
    const result = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg1" });
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkTaps?api-version=2018-12-01"
    );
  });

  test("get returns a single tap for the fully qualified path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleTap));
    const client = makeClient(fetch);
    const tap = await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "test-vtap" });
    expect(tap.name).toBe("test-vtap");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${TAP_PATH}?api-version=2018-12-01`);
  });

  test("createOrUpdate sends a JSON body and honours a 201 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, sampleTap));
    const client = makeClient(fetch);
    const created = await client.createOrUpdate(
      { subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "test-vtap" },
      { location: "centraluseuap", properties: { destinationPort: 4789 } }
    );
    expect(created.etag).toBe("etag");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      location: "centraluseuap",
      properties: { destinationPort: 4789 },
    });
  });

  test("updateTags patches the tags object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ...sampleTap, tags: { tag1: "value1" } }));
    const client = makeClient(fetch);
    const updated = await client.updateTags(
      { subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "test-vtap" },
      { tags: { tag1: "value1" } }
    );
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete accepts a 202 Accepted long-running response with no body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 202 }));
    const client = makeClient(fetch);
    await expect(
      client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "test-vtap" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${TAP_PATH}?api-version=2018-12-01`);
  });

  test("delete also accepts a 204 No Content response", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "test-vtap" })
    ).resolves.toBeUndefined();
  });

  test("retries a 429 response honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "throttled" }, { "Retry-After": "0" }) : jsonResponse(200, sampleTap)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const tap = await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "test-vtap" });
    expect(tap.name).toBe("test-vtap");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a VirtualNetworkTapApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { code: "NotFound", message: "Tap not found" }));
    const client = makeClient(fetch);
    const err = await client
      .get({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "gone" })
      .catch((e: unknown) => e);
    expect(err instanceof VirtualNetworkTapApiError).toBe(true);
    const apiError = err as VirtualNetworkTapApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Tap not found");
  });

  test("does not retry a non-retryable 400 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { message: "bad request" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "x" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts a request that exceeds the per-call timeout", async () => {
    const slowFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    const client = new VirtualNetworkTapClient({
      fetch: slowFetch as typeof globalThis.fetch,
      token: "t",
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "x" })).rejects.toThrow();
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleTap));
    let counter = 0;
    const client = new VirtualNetworkTapClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "x" });
    await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "x" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("listNext follows a nextLink on the same origin", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [sampleTap] }));
    const client = makeClient(fetch);
    await client.listNext(
      "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworkTaps?api-version=2018-12-01&$skiptoken=abc"
    );
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworkTaps?api-version=2018-12-01&$skiptoken=abc"
    );
  });

  test("listNext rejects an off-origin nextLink", () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    expect(() => client.listNext("https://evil.example.com/steal")).toThrow(
      "nextLink must stay on the configured API origin"
    );
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}",
      { subscriptionId: "sub 1" },
      { "api-version": "2018-12-01", top: undefined }
    );
    expect(url).toBe("https://management.azure.com/subscriptions/sub%201?api-version=2018-12-01");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("does not leak CR or LF from query values into the URL", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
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

  test("virtual_network_taps_list_all handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [sampleTap] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("virtual_network_taps_list_all", { subscriptionId: "sub-1" }, client);
    expect(result).toEqual({ value: [sampleTap] });
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworkTaps?api-version=2018-12-01"
    );
  });

  test("virtual_network_taps_create_or_update validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleTap));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "virtual_network_taps_create_or_update",
      {
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
        tapName: "test-vtap",
        body: { location: "centraluseuap", properties: { destinationPort: 4789 } },
      },
      client
    );
    expect(result).toEqual(sampleTap);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      location: "centraluseuap",
      properties: { destinationPort: 4789 },
    });
  });

  test("virtual_network_taps_update_tags forwards the tags object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleTap));
    const client = makeClient(fetch);
    await callMcpTool(
      "virtual_network_taps_update_tags",
      { subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "test-vtap", body: { tags: { env: "prod" } } },
      client
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ tags: { env: "prod" } });
  });

  test("virtual_network_taps_delete resolves without a body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      callMcpTool("virtual_network_taps_delete", { subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "t" }, client)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("virtual_network_taps_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "t", extra: true }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg1", tapName: "t" }).success).toBe(
      true
    );
  });

  test("rejects an invalid resource group name", () => {
    const tool = MCP_TOOLS_BY_NAME.get("virtual_network_taps_list_by_resource_group");
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg/1" }).success).toBe(false);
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
      expect(ep.operationId.startsWith("VirtualNetworkTaps_")).toBe(true);
      expect(ep.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-azure.com-network-virtualnetworktap-2018-12-01-swagger", "test"))
    ).toBe(true);
  });
});
