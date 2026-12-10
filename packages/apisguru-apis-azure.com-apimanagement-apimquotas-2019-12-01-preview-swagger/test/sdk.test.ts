import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  COUNTER_PARAMS,
  NEXT_PAGE,
  PERIOD_PARAMS,
  QUOTA_BODY,
  QUOTA_COUNTER,
  QUOTA_PAGE,
  QUOTA_PATH,
  QUOTA_PERIOD_PATH,
  QUOTA_PERIOD_TEMPLATE,
  QUOTA_TEMPLATE,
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
      `GET ${QUOTA_TEMPLATE}`,
      `PATCH ${QUOTA_TEMPLATE}`,
      `GET ${QUOTA_PERIOD_TEMPLATE}`,
      `PATCH ${QUOTA_PERIOD_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "QuotaByCounterKeys_ListByService",
      "QuotaByCounterKeys_Update",
      "QuotaByPeriodKeys_Get",
      "QuotaByPeriodKeys_Update",
    ]);
  });
});

describe("OrchidClient", () => {
  test("quotaByCounterKeysListByService hits the quota path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.quotaByCounterKeysListByService(COUNTER_PARAMS);
    expect(result).toEqual(QUOTA_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(QUOTA_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("quotaByCounterKeysUpdate sends a PATCH with a JSON body and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    const result = await client.quotaByCounterKeysUpdate({ ...COUNTER_PARAMS, body: QUOTA_BODY });
    expect(result).toEqual({ status: 204 });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(QUOTA_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("custom-version");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(QUOTA_BODY));
  });

  test("quotaByPeriodKeysGet resolves the period path template", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_COUNTER));
    const client = new OrchidClient({ fetch });
    const result = await client.quotaByPeriodKeysGet(PERIOD_PARAMS);
    expect(result.counterKey).toBe("ba");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(QUOTA_PERIOD_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
  });

  test("quotaByPeriodKeysUpdate sends a PATCH to the period path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.quotaByPeriodKeysUpdate({ ...PERIOD_PARAMS, body: QUOTA_BODY });
    expect(result.status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(QUOTA_PERIOD_PATH);
    expect(calls[0]?.body).toBe(JSON.stringify(QUOTA_BODY));
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.quotaByCounterKeysListByService(COUNTER_PARAMS);
    await client.quotaByCounterKeysListByService(COUNTER_PARAMS);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(NEXT_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).resolves.toEqual(NEXT_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 502 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadGateway" } }, 502));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.quotaByCounterKeysListByService(COUNTER_PARAMS).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ error: { code: "BadGateway" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.quotaByPeriodKeysGet(PERIOD_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(QUOTA_PERIOD_TEMPLATE, { ...PERIOD_PARAMS, quotaCounterKey: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(QUOTA_PERIOD_TEMPLATE, { ...PERIOD_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(QUOTA_PERIOD_TEMPLATE, COUNTER_PARAMS)).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(QUOTA_TEMPLATE, COUNTER_PARAMS)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(QUOTA_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.quotaByCounterKeysListByService(COUNTER_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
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
      client.quotaByCounterKeysListByService(COUNTER_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${QUOTA_TEMPLATE}`,
      `PATCH ${QUOTA_TEMPLATE}`,
      `GET ${QUOTA_PERIOD_TEMPLATE}`,
      `PATCH ${QUOTA_PERIOD_TEMPLATE}`,
    ]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "QuotaByCounterKeys_ListByService",
      "QuotaByCounterKeys_Update",
      "QuotaByPeriodKeys_Get",
      "QuotaByPeriodKeys_Update",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("quota_by_counter_keys_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTA_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_by_counter_keys_list_by_service");
    if (!tool) {
      throw new Error("quota_by_counter_keys_list_by_service tool missing");
    }
    const result = await tool.handler(COUNTER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUOTA_PAGE));
    expect(calls[0]?.url.pathname).toBe(QUOTA_PATH);
  });

  test("quota_by_counter_keys_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quota_by_counter_keys_update");
    if (!tool) {
      throw new Error("quota_by_counter_keys_update tool missing");
    }
    const result = await tool.handler({ ...COUNTER_PARAMS, body: QUOTA_BODY });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(QUOTA_BODY);
  });

  test("quota_by_period_keys_get and quota_by_period_keys_update handlers execute", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? new Response(null, { status: 204 }) : json(QUOTA_COUNTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("quota_by_period_keys_get", PERIOD_PARAMS);
    expect(got.isError).toBeUndefined();
    expect(got.content[0]?.text).toBe(JSON.stringify(QUOTA_COUNTER));
    const patched = await server.callTool("quota_by_period_keys_update", {
      ...PERIOD_PARAMS,
      body: QUOTA_BODY,
    });
    expect(patched.isError).toBeUndefined();
    expect(patched.content[0]?.text).toBe(JSON.stringify({ status: 204 }));
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH"]);
    expect(calls[1]?.url.pathname).toBe(QUOTA_PERIOD_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("quota_by_period_keys_get", {
      ...PERIOD_PARAMS,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);
    const wrongType = await server.callTool("quota_by_counter_keys_update", {
      ...COUNTER_PARAMS,
      body: { callsCount: "many" },
    });
    expect(wrongType.isError).toBe(true);
    const failure = await server.callTool("quota_by_period_keys_get", PERIOD_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(4);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-apimanagement-apimquotas-2019-12-01-preview-swagger"
    );
    expect(server.version).toBe("0.0.1");
  });
});
