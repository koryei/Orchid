import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkUsageClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  parseLocation,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, UsagesListInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const USAGES = {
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
  nextLink: "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages?page=2",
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
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS declares the single Usages_List operation", () => {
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

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(sanitizePathParam("West US")).toBe("West%20US");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });

  test("parseLocation enforces the OpenAPI location pattern", () => {
    expect(parseLocation("West US")).toBe("West US");
    expect(parseLocation("westus2")).toBe("westus2");
    expect(() => parseLocation("west/us")).toThrow("Invalid location");
    expect(() => parseLocation("")).toThrow("location is required");
  });
});

describe("NetworkUsageClient", () => {
  test("listUsages calls the usages endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result?.value?.length).toBe(2);
    expect(result?.value?.[0]?.name.localizedValue).toBe("Virtual Networks");
    expect(result?.nextLink).toContain("page=2");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
  });

  test("listUsages honors a per-call apiVersion override and a custom base URL", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new NetworkUsageClient({ fetch: mock.fetch, baseUrl: "https://example.test/arm" });
    await client.listUsages({ subscriptionId: "sub-1", location: "eastus", apiVersion: "2019-01-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/arm/subscriptions/sub-1/providers/Microsoft.Network/locations/eastus/usages");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("listUsages sends the bearer token when configured", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "token-abc" });
    await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listUsages accepts a spaced location and encodes it in the path", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listUsages({ subscriptionId: "subid", location: "West US" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/locations/West%20US/usages");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(USAGES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result?.value?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toBeInstanceOf(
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

    await expect(client.listUsages({ subscriptionId: "subid", location: "we/st" })).rejects.toThrow(
      "Invalid location"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts the request when the caller signal fires", async () => {
    const controller = new AbortController();
    const abortingFetch = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      controller.abort();
      const signal = init?.signal;
      if (signal?.aborted) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      return jsonResponse(USAGES);
    };
    const client = createClient({
      fetch: abortingFetch as typeof globalThis.fetch,
      maxRetries: 0,
      baseDelayMs: 1,
    });

    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus", signal: controller.signal })
    ).rejects.toThrow();
  });
});

describe("MCP tool handlers", () => {
  test("network_usage_usages_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_usage_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "subid", location: "westus" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages"
    );
  });

  test("network_usage_usages_list handler returns the usage list result", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const entry = findTool("network_usage_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;
    const scoped = createTools({ fetch: mock.fetch }).find((tool) => tool.name === "network_usage_usages_list");
    expect(scoped).toBeDefined();
    if (!scoped) return;

    const result = await scoped.handler({ subscriptionId: "subid", location: "westus" });
    expect(result).toEqual(USAGES);
  });

  test("network_usage_usages_list handler rejects an unknown property", async () => {
    const entry = findTool("network_usage_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ subscriptionId: "subid", location: "westus", extra: 1 }).success).toBe(
      false
    );
  });
});

describe("Zod schemas", () => {
  test("UsagesListInput rejects an empty subscription id", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "", location: "westus" }).success).toBe(false);
  });

  test("UsagesListInput requires the location", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "subid" }).success).toBe(false);
  });

  test("UsagesListInput accepts an optional apiVersion", () => {
    const parsed = UsagesListInput.safeParse({
      subscriptionId: "subid",
      location: "West US",
      apiVersion: "2018-08-01",
    });
    expect(parsed.success).toBe(true);
  });
});
