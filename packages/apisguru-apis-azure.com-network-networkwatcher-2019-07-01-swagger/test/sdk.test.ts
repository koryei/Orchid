import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const WATCHER = {
  etag: "W/\"00000000-0000-0000-0000-000000000000\"",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1",
  location: "eastus",
  name: "nw1",
  properties: { provisioningState: "Succeeded" },
  tags: {},
  type: "Microsoft.Network/networkWatchers",
};

const BASE_WATCHER = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  networkWatcherName: "nw1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [WATCHER] }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: "subid" });
    expect(result).toEqual({ value: [WATCHER] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = createClient({ fetch });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      networkWatcherName: "nw/1",
    });
    expect(result).toEqual(WATCHER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers/nw%2F1"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("createOrUpdate sends PUT with JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const payload = { location: "eastus", tags: { a: "b" } };
    const result = await client.networkWatchersCreateOrUpdate(BASE_WATCHER, payload);
    expect(result).toEqual(WATCHER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
  });

  test("updateTags issues PATCH and delete tolerates an empty 204 body", async () => {
    const patchMock = mockFetch(() => json(WATCHER));
    const patchClient = new OrchidClient({ fetch: patchMock.fetch });
    await patchClient.networkWatchersUpdateTags(BASE_WATCHER, { tags: { tag1: "value1" } });
    expect(patchMock.calls[0]?.method).toBe("PATCH");
    expect(patchMock.calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));

    const deleteMock = mockFetch(() => new Response(null, { status: 204 }));
    const deleteClient = new OrchidClient({ fetch: deleteMock.fetch });
    const deleted = await deleteClient.networkWatchersDelete(BASE_WATCHER);
    expect(deleted).toBeUndefined();
    expect(deleteMock.calls[0]?.method).toBe("DELETE");
  });

  test("action operations POST the body to their sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json({ access: "Allow", ruleName: "Rule1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersVerifyIpFlow(BASE_WATCHER, {
      direction: "Inbound",
      localIPAddress: "10.1.0.4",
    });
    expect(result).toEqual({ access: "Allow", ruleName: "Rule1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/networkWatchers/nw1/ipFlowVerify")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      direction: "Inbound",
      localIPAddress: "10.1.0.4",
    });
  });

  test("packet capture operations use the capture path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "pc1", packetCaptureStatus: "Stopped" }));
    const client = new OrchidClient({ fetch });
    const params = { ...BASE_WATCHER, packetCaptureName: "pc1" };
    await client.packetCapturesGetStatus(params);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1/queryStatus"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersGet(BASE_WATCHER)).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersGet(BASE_WATCHER)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersGet(BASE_WATCHER)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/networkWatchers")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.networkWatchersGet({ subscriptionId: "s", resourceGroupName: "rg", networkWatcherName: "" })
    ).toThrow("Missing required path parameter");
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nInjected: 1" } });
    return expect(crlf.networkWatchersGet(BASE_WATCHER)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.networkWatchersGet(BASE_WATCHER, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology"
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const payload = { value: [WATCHER] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "network_watchers_list_all");
    if (!entry) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await entry.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_watchers_create_or_update", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_watchers_create_or_update", {
      ...BASE_WATCHER,
      body: { location: "eastus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("packet_captures_stop handler stops the capture and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("packet_captures_stop", {
      ...BASE_WATCHER,
      packetCaptureName: "pc1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });
});
