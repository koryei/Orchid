import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkUsageClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  UsagesListAllInput,
  UsagesListInput,
  createServer,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";

const USAGES_RESULT = {
  value: [
    {
      currentValue: 8,
      id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/VirtualNetworks",
      limit: 50,
      name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
      unit: "Count",
    },
    {
      currentValue: 2,
      id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/NetworkInterfaces",
      limit: 350,
      name: { localizedValue: "Network Interfaces", value: "NetworkInterfaces" },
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
    const headerRecord: Record<string, string> = {};
    const headers = new Headers(init?.headers);
    headers.forEach((value, key) => {
      headerRecord[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers: headerRecord });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the Usages_List operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe(USAGES_PATH);
    expect(entry?.operationId).toBe("Usages_List");
  });

  test("MCP_TOOLS exposes every endpoint with a strict schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(MCP_TOOLS.length).toBeGreaterThanOrEqual(1);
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
  test("buildPath substitutes subscriptionId and location", () => {
    expect(buildPath(USAGES_PATH, { subscriptionId: "sub-1", location: "westus" })).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/locations/westus/usages"
    );
  });

  test("buildPath rejects a missing parameter", () => {
    expect(() => buildPath(USAGES_PATH, { subscriptionId: "sub-1" })).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("westus")).toBe("westus");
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
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result?.value?.length).toBe(2);
    expect(result?.value?.[0]?.name?.value).toBe("VirtualNetworks");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(call?.headers["accept"]).toBe("application/json");
  });

  test("listUsages honours a per-call api-version override", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const client = new NetworkUsageClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listUsages({ subscriptionId: "subid", location: "eastus", apiVersion: "2019-01-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("listAllUsages follows nextLink across pages", async () => {
    const nextLink = "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages?page=2";
    const mock = makeFetch([
      jsonResponse({ value: [USAGES_RESULT.value[0]], nextLink }),
      jsonResponse({ value: [USAGES_RESULT.value[1]] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const usages = await client.listAllUsages({ subscriptionId: "subid", location: "westus" });

    expect(usages.length).toBe(2);
    expect(mock.calls.length).toBe(2);
    expect(mock.calls[1]?.url).toBe(nextLink);
  });

  test("listAllUsages blocks a cross-origin nextLink", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [], nextLink: "https://evil.example.com/steal" }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow(
      "nextLink origin mismatch"
    );
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(USAGES_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });

    expect(result?.value?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 until maxRetries then throws ApiError", async () => {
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

  test("rejects an empty subscription id without issuing a request", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listUsages({ subscriptionId: "", location: "westus" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty location without issuing a request", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listUsages({ subscriptionId: "subid", location: "" })).rejects.toThrow(
      "location is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });

  test("times out a hanging request into an ApiError", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("aborted");
          err.name = "AbortError";
          reject(err);
        });
      })) as typeof globalThis.fetch;
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0, baseDelayMs: 1 });

    await expect(client.listUsages({ subscriptionId: "subid", location: "westus" })).rejects.toBeInstanceOf(
      ApiError
    );
  });
});

describe("MCP tools", () => {
  test("network_usages_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "subid", location: "westus" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(USAGES_RESULT);
    expect(mock.calls.length).toBe(1);
  });

  test("network_usages_list_all handler aggregates pages", async () => {
    const nextLink = "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages?page=2";
    const mock = makeFetch([
      jsonResponse({ value: [USAGES_RESULT.value[0]], nextLink }),
      jsonResponse({ value: [USAGES_RESULT.value[1]] }),
    ]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_usages_list_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "subid", location: "westus", maxPages: 5 });
    expect(result).toEqual([...USAGES_RESULT.value]);
  });

  test("createServer dispatches by tool name and rejects unknown tools", async () => {
    const mock = makeFetch([jsonResponse(USAGES_RESULT)]);
    const server = createServer({ fetch: mock.fetch });

    const result = await server.call("network_usages_list", { subscriptionId: "subid", location: "westus" });
    expect(result).toEqual(USAGES_RESULT);

    await expect(server.call("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
  });
});

describe("Zod schemas", () => {
  test("UsagesListInput rejects unknown properties", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "westus", extra: 1 }).success).toBe(false);
  });

  test("UsagesListInput rejects an empty subscription id or location", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "", location: "westus" }).success).toBe(false);
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "" }).success).toBe(false);
  });

  test("UsagesListInput rejects a location with unsafe characters", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "../etc" }).success).toBe(false);
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "west-us_1.2" }).success).toBe(true);
  });

  test("UsagesListAllInput bounds maxPages", () => {
    expect(UsagesListAllInput.safeParse({ subscriptionId: "s", location: "westus", maxPages: 0 }).success).toBe(
      false
    );
    expect(UsagesListAllInput.safeParse({ subscriptionId: "s", location: "westus", maxPages: 3 }).success).toBe(
      true
    );
  });
});
