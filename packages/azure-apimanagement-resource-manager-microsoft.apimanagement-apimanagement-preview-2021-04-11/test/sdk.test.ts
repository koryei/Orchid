import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CHECK_BODY,
  CHECK_RESPONSE,
  CONNECTIVITY_PATH,
  CONNECTIVITY_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${CONNECTIVITY_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PerformConnectivityCheckAsync");
  });
});

describe("OrchidClient", () => {
  test("performConnectivityCheckAsync posts the body with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CHECK_RESPONSE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY });
    expect(result).toEqual(CHECK_RESPONSE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CONNECTIVITY_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBe(JSON.stringify(CHECK_BODY));
  });

  test("resolves access tokens lazily on every call", async () => {
    const { fetch, calls } = mockFetch(() => json(CHECK_RESPONSE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY });
    await client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY });
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CHECK_RESPONSE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.performConnectivityCheckAsync({
      ...SERVICE_PARAMS,
      resourceGroupName: "rg name",
      body: CHECK_BODY,
    });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/connectivityCheck`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(CHECK_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY })
    ).resolves.toEqual(CHECK_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 202 accepted response with no body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY })
    ).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CHECK_RESPONSE));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(
      client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.performConnectivityCheckAsync({ ...SERVICE_PARAMS, body: CHECK_BODY }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  const VALID_INPUT = { ...SERVICE_PARAMS, body: CHECK_BODY };

  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`POST ${CONNECTIVITY_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(VALID_INPUT).success).toBe(true);
    }
  });

  test("perform_connectivity_check_async handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CHECK_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "perform_connectivity_check_async");
    if (!tool) {
      throw new Error("perform_connectivity_check_async tool missing");
    }
    const result = await tool.handler(VALID_INPUT);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CHECK_RESPONSE));
    expect(calls[0]?.url.pathname).toBe(CONNECTIVITY_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CHECK_BODY);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("perform_connectivity_check_async", {
      ...SERVICE_PARAMS,
      body: { source: {}, destination: {}, protocol: "UDP" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("perform_connectivity_check_async", VALID_INPUT);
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
