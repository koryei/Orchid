import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  NetworkUsageClient,
  SDK_ENDPOINTS,
  createClient,
  type UsagesListResult,
} from "../src/client.js";
import { ListUsagesInput, MCP_TOOLS, createListUsagesTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE: UsagesListResult = {
  value: [
    {
      currentValue: 8,
      id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/VirtualNetworks",
      limit: 50,
      name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
      unit: "Count",
    },
    {
      currentValue: 3,
      id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/StaticPublicIPAddresses",
      limit: 20,
      name: { localizedValue: "Static Public IP Addresses", value: "StaticPublicIPAddresses" },
      unit: "Count",
    },
  ],
  nextLink: "https://management.azure.com/subscriptions/subid/next",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the usages list operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages"
    );
    expect(endpoint?.operationId).toBe("Usages_List");
  });

  test("MCP_TOOLS exposes a schema and handler for the same endpoint", () => {
    const tool = MCP_TOOLS.find(
      (entry) =>
        entry.method === "GET" &&
        entry.path ===
          "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("list_network_usages")?.operationId).toBe("Usages_List");
  });
});

describe("NetworkUsageClient", () => {
  test("builds the path with encoded segments and the api-version query", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "subid", location: "West US" });

    expect(result.value?.length).toBe(2);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/West%20US/usages"
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("honours a custom api version and base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new NetworkUsageClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listUsages({ subscriptionId: "s1", location: "westus", apiVersion: "2020-01-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.pathname).toBe("/subscriptions/s1/providers/Microsoft.Network/locations/westus/usages");
  });

  test("parses the usage fields of the response payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result.value?.[0]?.currentValue).toBe(8);
    expect(result.value?.[0]?.limit).toBe(50);
    expect(result.value?.[0]?.unit).toBe("Count");
    expect(result.value?.[0]?.name.localizedValue).toBe("Virtual Networks");
    expect(result.nextLink).toContain("/next");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result.value?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result.value?.[1]?.name.value).toBe("StaticPublicIPAddresses");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listUsages({ subscriptionId: "", location: "westus" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "x-test": "value\r\nInjected: 1" },
    });

    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_network_usages handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createListUsagesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ subscriptionId: "subid", location: "westus" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.[0]?.limit).toBe(50);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("list_network_usages schema rejects an empty subscription id", () => {
    const parsed = ListUsagesInput.safeParse({ subscriptionId: "", location: "westus" });
    expect(parsed.success).toBe(false);
  });

  test("list_network_usages schema rejects an invalid location", () => {
    const parsed = ListUsagesInput.safeParse({ subscriptionId: "subid", location: "west/us" });
    expect(parsed.success).toBe(false);
  });

  test("list_network_usages schema rejects unknown properties", () => {
    const parsed = ListUsagesInput.safeParse({
      subscriptionId: "subid",
      location: "westus",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
