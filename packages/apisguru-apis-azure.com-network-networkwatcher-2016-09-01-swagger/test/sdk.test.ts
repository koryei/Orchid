import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RG = "my-rg";
const NW = "my-watcher";
const PC = "my-capture";

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(19);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`);
    expect(keys).toContain(
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll builds the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "/subscriptions/x", name: "w1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll(SUB_ID);
    expect(result.value?.[0]?.name).toBe("w1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/networkWatchers`);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersList scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.networkWatchersList(RG, SUB_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers`
    );
  });

  test("networkWatchersCreateOrUpdate sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NW, location: "eastus" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.networkWatchersCreateOrUpdate(RG, NW, SUB_ID, { location: "eastus" });
    expect(created.location).toBe("eastus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("networkWatchersDelete tolerates an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const client = new OrchidClient({ fetch });
    await expect(client.networkWatchersDelete(RG, NW, SUB_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("packetCapturesGetStatus posts to queryStatus and decodes the status", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PC, packetCaptureStatus: "Running" }));
    const client = new OrchidClient({ fetch });
    const status = await client.packetCapturesGetStatus(RG, NW, PC, SUB_ID);
    expect(status.packetCaptureStatus).toBe("Running");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}/packetCaptures/${PC}/queryStatus`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll(SUB_ID)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersGet(RG, NW, SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersGetTopology(RG, NW, SUB_ID, { targetResourceGroupName: RG })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.packetCapturesList(RG, NW, SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB_ID })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.networkWatchersListAll(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "w1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"w1"}]}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("packet_captures_create handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PC }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("packet_captures_create", {
      resourceGroupName: RG,
      networkWatcherName: NW,
      packetCaptureName: PC,
      subscriptionId: SUB_ID,
      body: { properties: { target: "/subscriptions/x/vm/vm1", storageLocation: { storageId: "store" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.target).toBe("/subscriptions/x/vm/vm1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("network_watchers_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_watchers_get", {
      resourceGroupName: RG,
      networkWatcherName: NW,
      subscriptionId: SUB_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toBe("apisguru-apis-azure.com-network-networkwatcher-2016-09-01-swagger");
  });
});
