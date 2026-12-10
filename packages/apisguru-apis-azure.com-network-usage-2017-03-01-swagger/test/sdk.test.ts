import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkUsageClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, UsagesListInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const USAGES_RESULT = {
  value: [
    {
      currentValue: 1,
      limit: 100,
      name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
      unit: "Count",
    },
  ],
  nextLink: "https://management.azure.com/next",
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single Network Usages operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe("/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages");
    expect(entry?.operationId).toBe("Usages_List");
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_usage_usages_list")?.operationId).toBe("Usages_List");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages", {
        subscriptionId: "sub-1",
        location: "westus",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Network/locations/westus/usages");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and encodes segments", () => {
    expect(sanitizePathParam("westus 2")).toBe("westus%202");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkUsageClient", () => {
  test("listUsages calls the usages endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "sub-1", location: "westus" });

    expect(result?.value?.[0]?.unit).toBe("Count");
    expect(result?.value?.[0]?.name?.value).toBe("VirtualNetworks");
    expect(result?.nextLink).toBe("https://management.azure.com/next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/locations/westus/usages");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("listUsages honours a custom base URL and api version", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const client = new NetworkUsageClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api",
      apiVersion: "2020-01-01",
    });
    await client.listUsages({ subscriptionId: "sub-2", location: "eastus" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/subscriptions/sub-2/providers/Microsoft.Network/locations/eastus/usages");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(USAGES_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listUsages({ subscriptionId: "sub-1", location: "westus" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listUsages({ subscriptionId: "sub-1", location: "westus" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listUsages({ subscriptionId: "sub-1", location: "westus" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listUsages({ subscriptionId: "sub-1", location: "westus" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listUsages({ subscriptionId: "", location: "westus" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an invalid location before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listUsages({ subscriptionId: "sub-1", location: "west/us" })).rejects.toThrow(
      "Invalid location"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listUsages({ subscriptionId: "sub-1", location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listUsages({ subscriptionId: "sub-1", location: "westus" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("network_usage_usages_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_usage_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", location: "westus" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(USAGES_RESULT);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/locations/westus/usages"
    );
  });

  test("network_usage_usages_list handler rejects a malformed input", async () => {
    const mock = makeFetch([]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_usage_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ subscriptionId: "sub-1" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("UsagesListInput rejects unknown properties", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "westus", extra: true }).success).toBe(false);
  });

  test("UsagesListInput rejects an empty subscription id", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "", location: "westus" }).success).toBe(false);
  });

  test("UsagesListInput rejects a location with slashes", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "west/us" }).success).toBe(false);
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "westus2" }).success).toBe(true);
  });
});
