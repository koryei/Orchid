import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { CONSOLE_PATH, DISABLED, ENABLED, NOT_FOUND, OPERATIONS, STATUS, SUB_ID } from "./fixtures";

const CONSOLE_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.SerialConsole/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}/disableConsole",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}/enableConsole",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(4);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.SerialConsole/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getConsoleStatus interpolates the subscription and defaults the console name", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS));
    const client = new OrchidClient({ fetch });
    const result = await client.getConsoleStatus({ subscriptionId: SUB_ID });
    expect(result).toEqual(STATUS);
    expect(calls[0]?.url.pathname).toBe(CONSOLE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("disableConsole and enableConsole post to the action sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("disableConsole") ? DISABLED : ENABLED));
    const client = new OrchidClient({ fetch });
    const disabled = await client.disableConsole({ subscriptionId: SUB_ID, defaultName: "default" });
    expect(disabled).toEqual(DISABLED);
    const enabled = await client.enableConsole({ subscriptionId: SUB_ID });
    expect(enabled).toEqual(ENABLED);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CONSOLE_PATH}/disableConsole`,
      `${CONSOLE_PATH}/enableConsole`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("surfaces 404 subscription-not-found payloads as ApiError with the parsed body", async () => {
    const { fetch } = mockFetch(() => json(NOT_FOUND, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.getConsoleStatus({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual(NOT_FOUND);
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getConsoleStatus({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(CONSOLE_TEMPLATE, { subscriptionId: "../other", default: "default" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl(CONSOLE_TEMPLATE, { subscriptionId: "a/b", default: "default" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(CONSOLE_TEMPLATE, { subscriptionId: "", default: "default" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getConsoleStatus({ subscriptionId: SUB_ID });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS));
    const client = new OrchidClient({ fetch });
    await client.getConsoleStatus({ subscriptionId: SUB_ID }, { apiVersion: "2020-01-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("serial_console_list_operations handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "serial_console_list_operations");
    if (!tool) {
      throw new Error("serial_console_list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("serial_console_get_console_status validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(NOT_FOUND, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("serial_console_get_console_status", { subscriptionId: "bad id!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("serial_console_get_console_status", { subscriptionId: SUB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("disable and enable console tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("disableConsole") ? DISABLED : ENABLED));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const disabled = await server.callTool("serial_console_disable_console", { subscriptionId: SUB_ID });
    expect(disabled.isError).toBeUndefined();
    expect(JSON.parse(disabled.content[0]?.text ?? "{}")).toEqual(DISABLED);
    const enabled = await server.callTool("serial_console_enable_console", {
      subscriptionId: SUB_ID,
      defaultParameter: "default",
    });
    expect(enabled.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CONSOLE_PATH}/disableConsole`,
      `${CONSOLE_PATH}/enableConsole`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
