import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  SDK_ENDPOINTS,
  SqlOperationsClient,
  createClient,
} from "../src/client.js";
import { ListOperationsInput, MCP_TOOLS, createListOperationsTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
}

const SAMPLE = {
  value: [
    {
      name: "Microsoft.Sql/servers/read",
      display: {
        operation: "Get server details",
        provider: "Microsoft SQL Database",
        resource: "Server",
      },
    },
    {
      name: "Microsoft.Sql/servers/databases/read",
      display: {
        operation: "Get database details",
        provider: "Microsoft SQL Database",
        resource: "Database",
      },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Sql/operations?page=2",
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /providers/Microsoft.Sql/operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/providers/Microsoft.Sql/operations");
    expect(endpoint?.operationId).toBe("Operations_List");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "GET" && entry.path === "/providers/Microsoft.Sql/operations"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("sql_operations_list")?.path).toBe("/providers/Microsoft.Sql/operations");
  });
});

describe("SqlOperationsClient", () => {
  test("sends the api-version query parameter and the default API version", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result.value?.length).toBe(2);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Sql/operations");
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
  });

  test("honours a caller supplied api version and base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new SqlOperationsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listOperations({ apiVersion: "2021-11-01" });

    expect(result.nextLink).toContain("page=2");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2021-11-01");
  });

  test("parses operation display metadata", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations({ apiVersion: "2014-04-01" });

    expect(result.value?.[0]?.name).toBe("Microsoft.Sql/servers/read");
    expect(result.value?.[0]?.display?.resource).toBe("Server");
    expect(result.value?.[1]?.display?.operation).toBe("Get database details");
  });

  test("attaches a bearer token from the accessToken option", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-value" });
    await client.listOperations();

    expect(mock.calls[0]?.authorization).toBe("Bearer token-value");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listOperations();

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
    const result = await client.listOperations();

    expect(result.value?.[0]?.name).toBe("Microsoft.Sql/servers/read");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base url (SSRF guard)", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nHost: evil" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("sql_operations_list handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createListOperationsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiVersion: "2014-04-01" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.length).toBe(2);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("sql_operations_list schema rejects an empty api version", () => {
    const parsed = ListOperationsInput.safeParse({ apiVersion: "" });
    expect(parsed.success).toBe(false);
  });

  test("sql_operations_list schema rejects unknown properties", () => {
    const parsed = ListOperationsInput.safeParse({ apiVersion: "2014-04-01", unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("findTool returns undefined for an unknown tool name", () => {
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});
