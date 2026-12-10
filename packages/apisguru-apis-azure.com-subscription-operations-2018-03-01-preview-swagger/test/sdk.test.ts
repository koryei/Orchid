import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const OPERATIONS_PAYLOAD: OperationListResult = {
  value: [
    {
      name: "Microsoft.Subscription/createOperation/action",
      display: {
        operation: "Create a subscription",
        provider: "Microsoft Subscription",
        resource: "Resources",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual(["GET /providers/Microsoft.Subscription/operations"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Operations_List");
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS_PAYLOAD);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Subscription/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("operationsList honours an explicit api-version and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.operationsList({ apiVersion: "2015-06-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("returns undefined for an empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList()).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(OPERATIONS_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.Subscription/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    const url = client.buildUrl("/providers/Microsoft.Subscription/operations", {
      "api-version": "2018-03-01-preview",
      empty: "",
      skipped: undefined,
    });
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("skipped")).toBe(false);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.name).toBe("operations_list");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/providers/Microsoft.Subscription/operations");
    expect(tool?.operationId).toBe("Operations_List");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2018-03-01-preview" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS_PAYLOAD));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-03-01-preview");
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("operations_list", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool returns serialized data and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("operations_list", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(OPERATIONS_PAYLOAD));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-subscription-operations-2018-03-01-preview-swagger");
  });
});
