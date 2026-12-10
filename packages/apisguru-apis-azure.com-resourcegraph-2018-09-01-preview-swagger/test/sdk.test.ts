import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceGraphClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type QueryRequest,
  type QueryResponse,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1`;
const CHANGE_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

const QUERY: QueryRequest = {
  subscriptions: [SUBSCRIPTION],
  query: "Resources | project id, name",
  options: { $top: 2 },
};

const QUERY_RESPONSE: QueryResponse = {
  count: 1,
  totalRecords: 1,
  resultTruncated: "false",
  data: {
    columns: [
      { name: "id", type: "string" },
      { name: "name", type: "string" },
    ],
    rows: [[RESOURCE_ID, "vm1"]],
  },
};

const CHANGE_DATA = {
  changeId: CHANGE_ID,
  beforeSnapshot: { timestamp: "2024-01-01T00:00:00Z" },
  afterSnapshot: { timestamp: "2024-01-01T01:00:00Z", content: { sku: "Standard" } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.ResourceGraph/operations",
      "POST /providers/Microsoft.ResourceGraph/resourceChangeDetails",
      "POST /providers/Microsoft.ResourceGraph/resourceChanges",
      "POST /providers/Microsoft.ResourceGraph/resources",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ResourceGraphClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ name: "Microsoft.ResourceGraph/resources/read" }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ResourceGraphClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceGraph/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("resources posts the query body and returns the tabular page", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESPONSE));
    const client = createClient({ fetch });
    const page = await client.resources(QUERY);
    expect(page).toEqual(QUERY_RESPONSE);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(QUERY);
    expect(new URL(call?.url ?? "").pathname).toBe("/providers/Microsoft.ResourceGraph/resources");
  });

  test("resourceChanges forwards interval, $top and $skipToken", async () => {
    const payload = { changes: [CHANGE_DATA], $skipToken: "next-page" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ResourceGraphClient({ fetch });
    const result = await client.resourceChanges({
      resourceId: RESOURCE_ID,
      interval: { start: "2024-01-01T00:00:00Z", end: "2024-01-02T00:00:00Z" },
      $top: 10,
      $skipToken: "tok",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ResourceGraph/resourceChanges");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(JSON.parse(calls[0]?.body ?? "{}").$top).toBe(10);
    expect(JSON.parse(calls[0]?.body ?? "{}").$skipToken).toBe("tok");
  });

  test("resourceChangeDetails posts resourceId and changeId", async () => {
    const { fetch, calls } = mockFetch(() => json(CHANGE_DATA));
    const client = new ResourceGraphClient({ fetch });
    const detail = await client.resourceChangeDetails({ resourceId: RESOURCE_ID, changeId: CHANGE_ID });
    expect(detail).toEqual(CHANGE_DATA);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.ResourceGraph/resourceChangeDetails"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ resourceId: RESOURCE_ID, changeId: CHANGE_ID });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUERY_RESPONSE)
    );
    const client = new ResourceGraphClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.resources(QUERY)).resolves.toEqual(QUERY_RESPONSE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ResourceGraphClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, unsafe protocols and CRLF header injection", async () => {
    const malformed = new ResourceGraphClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ResourceGraphClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const injected = new ResourceGraphClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ResourceGraphClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("resources_query validates its input and returns the page as text", async () => {
    const { fetch } = mockFetch(() => json(QUERY_RESPONSE));
    const server = createMcpServer(new ResourceGraphClient({ fetch }));
    const invalid = await server.callTool("resources_query", { subscriptions: [], query: "" });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("resources_query", QUERY);
    expect(valid.isError).toBeUndefined();
    expect(JSON.parse(valid.content[0]?.text ?? "{}")).toEqual(QUERY_RESPONSE);
  });

  test("resource_changes reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest", message: "nope" } }, 400));
    const server = createMcpServer(new ResourceGraphClient({ fetch }));
    const failure = await server.callTool("resource_changes", {
      resourceId: RESOURCE_ID,
      interval: { start: "2024-01-01T00:00:00Z", end: "2024-01-02T00:00:00Z" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("resource_change_details tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(CHANGE_DATA));
    const server = createMcpServer(new ResourceGraphClient({ fetch }));
    const result = await server.callTool("resource_change_details", {
      resourceId: RESOURCE_ID,
      changeId: CHANGE_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ resourceId: RESOURCE_ID, changeId: CHANGE_ID });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
