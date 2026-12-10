import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkOperationsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, OperationsListInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const OPERATION = {
  name: "Microsoft.Network/localnetworkgateways/read",
  display: {
    provider: "Microsoft Network",
    resource: "LocalNetworkGateway",
    operation: "Get LocalNetworkGateway",
    description: "Gets LocalNetworkGateway",
  },
  origin: "user,system",
  properties: {
    serviceSpecification: {
      metricSpecifications: [
        {
          name: "BytesSentRate",
          displayName: "Bytes Sent",
          unit: "Count",
          aggregationType: "Total",
          fillGapWithZero: false,
          availabilities: [{ timeGrain: "00:01:00", retention: "00:00:00", blobDuration: "01:00:00" }],
          dimensions: [],
        },
      ],
      logSpecifications: [{ name: "NetworkSecurityGroupEvent", displayName: "Network Security Group Event" }],
    },
  },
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
  test("SDK_ENDPOINTS covers the single Network operations path", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe("/providers/Microsoft.Network/operations");
    expect(entry?.operationId).toBe("Operations_List");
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
    expect(findTool("network_operations_list")?.path).toBe("/providers/Microsoft.Network/operations");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath passes static templates through unchanged", () => {
    expect(buildPath("/providers/Microsoft.Network/operations", {})).toBe(
      "/providers/Microsoft.Network/operations"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and CRLF injection", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkOperationsClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [OPERATION], nextLink: "next-page" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Network/localnetworkgateways/read");
    expect(result?.nextLink).toBe("next-page");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("listOperations honours an explicit api-version override", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listOperations({ apiVersion: "2019-02-01" });

    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-02-01");
  });

  test("listOperations resolves an empty 200 body to undefined", async () => {
    const mock = makeFetch([new Response(null, { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result).toBeUndefined();
  });

  test("uses a custom base URL", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new NetworkOperationsClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await client.listOperations();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/providers/Microsoft.Network/operations");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [OPERATION] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listOperations();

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

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("network_operations_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [OPERATION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ apiVersion: "2018-10-01" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ value: [OPERATION] });
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("network_operations_list handler keeps nextLink when present", async () => {
    const mock = makeFetch([jsonResponse({ value: [OPERATION], nextLink: "https://next" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_operations_list");
    if (!entry) throw new Error("tool missing");

    const result = await entry.handler({});
    expect(result).toEqual({ value: [OPERATION], nextLink: "https://next" });
  });

  test("network_operations_list handler defaults a missing value list", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_operations_list");
    if (!entry) throw new Error("tool missing");

    expect(await entry.handler({})).toEqual({ value: [] });
  });
});

describe("Zod schemas", () => {
  test("OperationsListInput rejects unknown properties", () => {
    expect(OperationsListInput.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("OperationsListInput rejects a malformed api version", () => {
    expect(OperationsListInput.safeParse({ apiVersion: "latest" }).success).toBe(false);
    expect(OperationsListInput.safeParse({ apiVersion: "2018-10-01" }).success).toBe(true);
  });

  test("OperationsListInput accepts an empty object", () => {
    expect(OperationsListInput.safeParse({}).success).toBe(true);
  });
});
