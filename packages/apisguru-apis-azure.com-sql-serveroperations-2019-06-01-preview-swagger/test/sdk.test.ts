import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const OPERATIONS_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/sqlcrudtest-7398/providers/Microsoft.Sql/servers/sqlcrudtest-4645/operations";

const PARAMS = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "sqlcrudtest-7398",
  serverName: "sqlcrudtest-4645",
};

const OPERATIONS_PAYLOAD = {
  value: [
    {
      id: `${OPERATIONS_PATH}/11111111-1111-1111-1111-111111111111`,
      name: "11111111-1111-1111-1111-111111111111",
      type: "Microsoft.Sql/servers/operations",
      properties: {
        operation: "MakeAllLogicalDatabasesAccessible",
        operationFriendlyName: "MAKE ALL DBS ACCESSIBLE",
        percentComplete: 0,
        serverName: "sqlcrudtest-4645",
        startTime: "2017-06-01T09:10:08.10Z",
        state: "InProgress",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/operations",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId === "ServerOperations_ListByServer")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServerOperations hits the ARM path with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new OrchidClient({ fetch, token: "azure-token" });
    const result = await client.listServerOperations(PARAMS);
    expect(result.value).toHaveLength(1);
    expect(result.value?.[0]?.properties?.state).toBe("InProgress");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer azure-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are URL-encoded and a custom api version is forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.listServerOperations({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/with space",
      serverName: "srv?a=b",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2Fwith%20space/providers/Microsoft.Sql/servers/srv%3Fa%3Db/operations"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.serverOperationsPath({ ...PARAMS, serverName: "" })).toThrow(
      "must not be empty"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listServerOperations(PARAMS);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServerOperations(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listServerOperations(PARAMS)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServerOperations(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("listAllServerOperations follows nextLink pagination", async () => {
    const pages: Response[] = [
      json({ value: [{ name: "op-1" }], nextLink: `https://management.azure.com${OPERATIONS_PATH}?page=2` }),
      json({ value: [{ name: "op-2" }] }),
    ];
    let index = 0;
    const { fetch, calls } = mockFetch(() => {
      const page = pages[index] ?? json({ value: [] });
      index += 1;
      return page;
    });
    const client = new OrchidClient({ fetch });
    const all = await client.listAllServerOperations(PARAMS);
    expect(all.map((op) => op.name)).toEqual(["op-1", "op-2"]);
    expect(calls).toHaveLength(2);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listServerOperations(PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: b" } });
    await expect(injected.listServerOperations(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes tools covering every OpenAPI operation with strict Zod schemas", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...keys]).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/operations",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_server_operations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_server_operations");
    if (!tool) {
      throw new Error("list_server_operations tool missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  test("list_all_server_operations handler paginates", async () => {
    const pages: Response[] = [
      json({ value: [{ name: "op-1" }], nextLink: `https://management.azure.com${OPERATIONS_PATH}?page=2` }),
      json({ value: [{ name: "op-2" }] }),
    ];
    let index = 0;
    const { fetch } = mockFetch(() => {
      const page = pages[index] ?? json({ value: [] });
      index += 1;
      return page;
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_all_server_operations", PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]").map((op: { name?: string }) => op.name)).toEqual([
      "op-1",
      "op-2",
    ]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_server_operations", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_server_operations", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
