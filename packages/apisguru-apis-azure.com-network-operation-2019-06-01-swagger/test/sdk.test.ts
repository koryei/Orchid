import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkOperationsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, OperationsListInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const OPERATIONS_PAGE = {
  value: [
    {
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
              aggregationType: "Total",
              unit: "Count",
              availabilities: [{ timeGrain: "00:01:00", blobDuration: "01:00:00", retention: "00:00:00" }],
              dimensions: [{ name: "ApiName", displayName: "Api Name", internalName: "apiName" }],
            },
          ],
          logSpecifications: [{ name: "NetworkSecurityGroupEvent", displayName: "Network Security Group Event" }],
        },
      },
    },
  ],
  nextLink: undefined,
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
  test("SDK_ENDPOINTS declares the single Network operations endpoint", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe("/providers/Microsoft.Network/operations");
    expect(entry?.operationId).toBe("Operations_List");
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      const sdk = SDK_ENDPOINTS.find((e) => e.method === tool.method && e.path === tool.path);
      expect(sdk?.operationId).toBe(tool.operationId);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_operations_list")?.path).toBe("/providers/Microsoft.Network/operations");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("NetworkOperationsClient", () => {
  test("listOperations calls the operations endpoint with the default api-version", async () => {
    const mock = makeFetch([jsonResponse(OPERATIONS_PAGE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.length).toBe(1);
    expect(result?.value?.[0]?.origin).toBe("user,system");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("listOperations honours an explicit api-version override", async () => {
    const mock = makeFetch([jsonResponse(OPERATIONS_PAGE)]);
    const client = new NetworkOperationsClient({ fetch: mock.fetch });
    await client.listOperations({ apiVersion: "2020-01-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("listOperations uses a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(OPERATIONS_PAGE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await client.listOperations();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/providers/Microsoft.Network/operations");
  });

  test("listAllOperations follows nextLink across pages", async () => {
    const mock = makeFetch([
      jsonResponse({
        value: [{ name: "first" }],
        nextLink: "https://management.azure.com/providers/Microsoft.Network/operations?api-version=2019-06-01&$skiptoken=abc",
      }),
      jsonResponse({ value: [{ name: "second" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const all = await client.listAllOperations();

    expect(all.map((entry) => entry.name)).toEqual(["first", "second"]);
    expect(mock.calls.length).toBe(2);
  });

  test("listAllOperations rejects a cross-origin nextLink", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [], nextLink: "https://evil.test/steal" }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllOperations()).rejects.toThrow("nextLink origin mismatch");
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(OPERATIONS_PAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listOperations();

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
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
    const mock = makeFetch([jsonResponse(OPERATIONS_PAGE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(OPERATIONS_PAGE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("network_operations_list handler validates input and returns the operation list", async () => {
    const mock = makeFetch([jsonResponse(OPERATIONS_PAGE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ apiVersion: "2019-06-01" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(OPERATIONS_PAGE);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("network_operations_list handler rejects an unknown property", async () => {
    const mock = makeFetch([jsonResponse(OPERATIONS_PAGE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ unexpected: true });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      await entry.handler(parsed.data);
    }
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("OperationsListInput accepts an empty object and a valid api-version", () => {
    expect(OperationsListInput.safeParse({}).success).toBe(true);
    expect(OperationsListInput.safeParse({ apiVersion: "2019-06-01" }).success).toBe(true);
    expect(OperationsListInput.safeParse({ apiVersion: "2019-06-01-preview" }).success).toBe(true);
  });

  test("OperationsListInput rejects malformed api-versions", () => {
    expect(OperationsListInput.safeParse({ apiVersion: "latest" }).success).toBe(false);
    expect(OperationsListInput.safeParse({ apiVersion: "" }).success).toBe(false);
    expect(OperationsListInput.safeParse({ apiVersion: 20190601 }).success).toBe(false);
  });
});
