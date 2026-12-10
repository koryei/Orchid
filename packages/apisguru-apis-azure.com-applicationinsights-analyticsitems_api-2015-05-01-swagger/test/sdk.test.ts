import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AnalyticsItem,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const component = {
  subscriptionId: "sub-1",
  resourceGroupName: "my-resource-group",
  resourceName: "my-component",
  scopePath: "analyticsItems" as const,
};

const sampleItem: AnalyticsItem = {
  Id: "3466c160-4a10-4df8-afdf-0007f3f6dee5",
  Name: "Exceptions - New in the last 24 hours",
  Content: "exceptions | summarize count() by problemId",
  Scope: "shared",
  Type: "query",
  Version: "1.0",
};

const ALL_ENDPOINTS = [
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item",
].sort();

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(ALL_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listItems expands path params and forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleItem]));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const items = await client.listItems({ ...component, scope: "user", type: "query", includeContent: true });
    expect(items).toHaveLength(1);
    expect(items[0]?.Id).toBe(sampleItem.Id);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/my-resource-group/providers/microsoft.insights/components/my-component/analyticsItems"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(url.searchParams.get("scope")).toBe("user");
    expect(url.searchParams.get("type")).toBe("query");
    expect(url.searchParams.get("includeContent")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listItems returns an empty array for a non-array payload", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listItems(component)).resolves.toEqual([]);
  });

  test("getItem encodes path segments and sends id/name filters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleItem));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const item = await client.getItem({ ...component, scopePath: "myanalyticsItems", id: "abc", name: "my item" });
    expect(item).toEqual(sampleItem);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/myanalyticsItems/item")).toBe(true);
    expect(url.searchParams.get("id")).toBe("abc");
    expect(url.searchParams.get("name")).toBe("my item");
    expect(calls[0]?.method).toBe("GET");
  });

  test("putItem sends a JSON body and overrideItem flag", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleItem));
    const client = new OrchidClient({ fetch });
    const result = await client.putItem({ ...component, item: sampleItem, overrideItem: true });
    expect(result).toEqual(sampleItem);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleItem);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("overrideItem")).toBe("true");
  });

  test("deleteItem resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteItem({ ...component, id: "abc" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([sampleItem])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const items = await client.listItems(component);
    expect(items).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listItems(component).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getItem(component)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listItems(component)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects empty required path parameters", async () => {
    const client = new OrchidClient({ fetch: async () => json([]) });
    await expect(client.listItems({ ...component, subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listItems(component, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe base URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const scriptClient = new OrchidClient({ baseUrl: "javascript:alert(1)" });
    expect(() => scriptClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safeClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(safeClient.buildUrl("/subscriptions", { apiVersion: "2015-05-01" }).origin).toBe(
      "https://management.azure.com"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: async () => json([]),
      headers: { "X-Test": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(client.listItems(component)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(ALL_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("analytics_items_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([sampleItem]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "analytics_items_list");
    if (!tool) {
      throw new Error("analytics_items_list tool missing");
    }
    const result = await tool.handler(component);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([sampleItem]);
  });

  test("analytics_items_put validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("analytics_items_put", { ...component, item: { Unknown: true } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("analytics_items_put", { ...component, item: sampleItem });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("analytics_items_get and analytics_items_delete handlers round-trip", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleItem));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("analytics_items_get", { ...component, id: "abc" });
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(sampleItem);
    const removed = await server.callTool("analytics_items_delete", { ...component, id: "abc" });
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
