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
  test("SDK_ENDPOINTS covers the single Usages_List operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages"
    );
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Usages_List");
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_usages_list")?.operationId).toBe("Usages_List");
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

  test("sanitizePathParam keeps slashes between segments and blocks hostile input", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(sanitizePathParam("West US")).toBe("West%20US");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkUsageClient", () => {
  test("listUsages calls the usages endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result?.value?.length).toBe(2);
    expect(result?.value?.[0]?.name?.value).toBe("VirtualNetworks");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("listUsages encodes a spaced location and honors an apiVersion override", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = new NetworkUsageClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listUsages({ subscriptionId: "subid", location: "West US", apiVersion: "2019-07-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/locations/West%20US/usages");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("listUsages returns the nextLink for paging", async () => {
    const mock = makeFetch([jsonResponse({ value: USAGES.value, nextLink: "https://example.test/next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result?.nextLink).toBe("https://example.test/next");
  });

  test("listUsagesByNextLink follows a same-origin nextLink", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsagesByNextLink({
      nextLink: "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages?api-version=2019-07-01&$skipToken=abc",
    });

    expect(result?.value?.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$skipToken")).toBe("abc");
  });

  test("listUsagesByNextLink rejects a cross-origin nextLink (SSRF)", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listUsagesByNextLink({ nextLink: "https://169.254.169.254/metadata/instance" })
    ).rejects.toThrow("URL origin mismatch (SSRF blocked)");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result?.value?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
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
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listUsages({ subscriptionId: "", location: "westus" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("network_usages_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "subid", location: "westus" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(USAGES);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("network_usages_list handler rejects an unknown property", async () => {
    const mock = makeFetch([jsonResponse(USAGES)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ subscriptionId: "subid", location: "westus", extra: true })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("UsagesListInput rejects unknown properties", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "westus", unexpected: true }).success).toBe(
      false
    );
  });

  test("UsagesListInput rejects an empty location", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "" }).success).toBe(false);
  });

  test("UsagesListInput accepts a spaced location", () => {
    const parsed = UsagesListInput.safeParse({ subscriptionId: "s", location: "West US" });
    expect(parsed.success).toBe(true);
  });
});
