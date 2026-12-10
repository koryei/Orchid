import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ElasticPoolOperationsClient,
  SDK_ENDPOINTS,
  createClient,
  type ElasticPoolOperationListResult,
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

const SCOPE = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "sqlcrudtestgroup",
  serverName: "sqlcrudtestserver",
  elasticPoolName: "testpool",
};
const OPERATION_ID = "55555555-5555-5555-5555-555555555555";
const POOL_ROOT = `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/elasticPools/${SCOPE.elasticPoolName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/operations",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/operations/{operationId}/cancel",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "ElasticPoolOperations_ListByElasticPool",
      "ElasticPoolOperations_Cancel",
    ]);
  });
});

describe("ElasticPoolOperationsClient", () => {
  test("listByElasticPool targets the management host with api-version and decodes JSON", async () => {
    const payload: ElasticPoolOperationListResult = {
      value: [
        {
          id: `${POOL_ROOT}/operations/${OPERATION_ID}`,
          name: OPERATION_ID,
          type: "Microsoft.Sql/servers/elasticPools/operations",
          properties: { operation: "UPDATE", percentComplete: 100, state: "COMPLETED" },
        },
      ],
      nextLink: "https://management.azure.com/next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ElasticPoolOperationsClient({ fetch, token: "secret-token" });
    const result = await client.listByElasticPool(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${POOL_ROOT}/operations`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("cancel posts to the operation cancel path and resolves on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.cancel(SCOPE, OPERATION_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${POOL_ROOT}/operations/${OPERATION_ID}/cancel`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 500 persists", async () => {
    const payload: ElasticPoolOperationListResult = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new ElasticPoolOperationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByElasticPool(SCOPE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "boom" }, 500));
    const failing = new ElasticPoolOperationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listByElasticPool(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ message: "boom" });
    }
    expect(down.calls).toHaveLength(1);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and non-http base URLs", async () => {
    const traversal = new ElasticPoolOperationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listByElasticPool({ ...SCOPE, elasticPoolName: ".." })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ElasticPoolOperationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByElasticPool(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(
      () => new ElasticPoolOperationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")
    ).toThrow("Unsupported protocol");

    const crlf = new ElasticPoolOperationsClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "bad\r\ntoken",
    });
    await expect(crlf.listByElasticPool(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("buildUrl keeps the configured origin and serialises query parameters", () => {
    const client = createClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/subscriptions/x", { "api-version": "2017-10-01-preview", empty: "" });
    expect(url.toString()).toBe(
      "https://management.azure.com/subscriptions/x?api-version=2017-10-01-preview"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("elastic_pool_operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: OPERATION_ID }] }));
    const tools = createMcpTools(new ElasticPoolOperationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "elastic_pool_operations_list");
    if (!tool) {
      throw new Error("elastic_pool_operations_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${OPERATION_ID}"}]}`);
  });

  test("elastic_pool_operations_cancel validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "conflict" }, 409));
    const server = createMcpServer(new ElasticPoolOperationsClient({ fetch }));
    const invalid = await server.callTool("elastic_pool_operations_cancel", {
      ...SCOPE,
      operationId: "not-a-uuid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("elastic_pool_operations_cancel", {
      ...SCOPE,
      operationId: OPERATION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("cancel tool succeeds and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ElasticPoolOperationsClient({ fetch }));
    const result = await server.callTool("elastic_pool_operations_cancel", {
      ...SCOPE,
      operationId: OPERATION_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
