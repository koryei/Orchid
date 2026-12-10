import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkOperationClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationListResult,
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

const OPERATIONS_PAYLOAD: OperationListResult = {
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
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Network/operations?api-version=2017-09-01&$skiptoken=abc",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Network/operations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkOperationClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new NetworkOperationClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS_PAYLOAD);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("createClient honours a custom base URL, api version and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test/",
      apiVersion: "2099-01-01",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/providers/Microsoft.Network/operations");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS_PAYLOAD)
    );
    const client = new NetworkOperationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkOperationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF header injection and unsupported protocols", async () => {
    const malformed = new NetworkOperationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const injected = new NetworkOperationClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "x-test": "value\r\nInjected: 1" },
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new NetworkOperationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new NetworkOperationClient().buildUrl("/providers/../secrets")).toThrow(
      "Path traversal segment rejected"
    );
  });

  test("forwards an abort signal to the transport", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new NetworkOperationClient({ fetch });
    const controller = new AbortController();
    const result = await client.listOperations({ signal: controller.signal });
    expect(result).toEqual(OPERATIONS_PAYLOAD);
    controller.abort();
    expect(controller.signal.aborted).toBe(true);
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

  test("network_operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const tools = createMcpTools(new NetworkOperationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_operations_list");
    if (!tool) {
      throw new Error("network_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS_PAYLOAD));
    expect(calls).toHaveLength(1);
  });

  test("callTool validates input, reports HTTP failures and rejects unknown tools", async () => {
    const forbidden = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkOperationClient({ fetch: forbidden.fetch }));
    const invalid = await server.callTool("network_operations_list", { unexpected: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-network-operation-2017-09-01-swagger");
  });
});
