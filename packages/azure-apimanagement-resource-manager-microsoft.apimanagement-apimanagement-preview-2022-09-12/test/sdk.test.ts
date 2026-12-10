import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CHECK_REQUEST,
  CHECK_RESPONSE,
  CONNECTIVITY_CHECK_PATH,
  SERVICE,
  TEMPLATES,
} from "./fixtures";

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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${TEMPLATES.connectivityCheck}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(ids.has("PerformConnectivityCheckAsync")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("performConnectivityCheckAsync posts to the connectivityCheck path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(CHECK_RESPONSE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST });
    expect(result.status).toBe(200);
    expect(result.data).toEqual(CHECK_RESPONSE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CONNECTIVITY_CHECK_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CHECK_REQUEST);
  });

  test("surfaces the Location header of a 202 Accepted long-running response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 202, headers: { Location: "https://management.azure.com/operations/1" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST });
    expect(result.status).toBe(202);
    expect(result.location).toBe("https://management.azure.com/operations/1");
    expect(result.data).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(CONNECTIVITY_CHECK_PATH);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(CHECK_RESPONSE));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST });
    await client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST });
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CHECK_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST });
    expect(result.data).toEqual(CHECK_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.connectivityCheck, { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(TEMPLATES.connectivityCheck, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.connectivityCheck)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CHECK_RESPONSE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = createClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.performConnectivityCheckAsync({ ...SERVICE, body: CHECK_REQUEST }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `POST ${TEMPLATES.connectivityCheck}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("perform_connectivity_check_async handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CHECK_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "perform_connectivity_check_async");
    if (!tool) {
      throw new Error("perform_connectivity_check_async tool missing");
    }
    const result = await tool.handler({ ...SERVICE, body: CHECK_REQUEST });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.status).toBe(200);
    expect(parsed.data).toEqual(CHECK_RESPONSE);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("perform_connectivity_check_async", {
      ...SERVICE,
      body: { protocol: "UDP" },
    });
    expect(invalid.isError).toBe(true);
    const missingBody = await server.callTool("perform_connectivity_check_async", { ...SERVICE });
    expect(missingBody.isError).toBe(true);
    const failure = await server.callTool("perform_connectivity_check_async", { ...SERVICE, body: CHECK_REQUEST });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CHECK_RESPONSE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
