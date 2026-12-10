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
  MANAGEMENT_SETTING,
  NAMED_VALUES_SETTING,
  SERVICE_PARAMS,
  SERVICE_PATH,
  SERVICE_TEMPLATE,
  SETTINGS_COLLECTION,
  SETTINGS_PATH,
  SETTINGS_TEMPLATE,
  SETTINGS_TYPE_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const EXPECTED_ENDPOINTS = [`GET ${SETTINGS_TEMPLATE}`, `GET ${SETTINGS_TYPE_TEMPLATE}`];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("tenantSettingsListByService sends api-version, bearer token and the $filter query", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.tenantSettingsListByService(SERVICE_PARAMS, { filter: "name eq 'x'" });
    expect(result).toEqual(SETTINGS_COLLECTION);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe(SETTINGS_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("tenantSettingsListByService omits an undefined filter", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS_COLLECTION));
    const client = createClient({ fetch });
    await client.tenantSettingsListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
  });

  test("tenantSettingsGet interpolates settingsType and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMED_VALUES_SETTING));
    const client = new OrchidClient({ fetch });
    const result = await client.tenantSettingsGet(
      { ...SERVICE_PARAMS, settingsType: "namedValues" },
      { apiVersion: "2023-01-01-preview" }
    );
    expect(result).toEqual(NAMED_VALUES_SETTING);
    expect(calls[0]?.url.pathname).toBe(`${SETTINGS_PATH}/namedValues`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-01-01-preview");
  });

  test("tenantSettingsGet resolves a lazily refreshed token", async () => {
    const { fetch, calls } = mockFetch(() => json(MANAGEMENT_SETTING));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.tenantSettingsGet({ ...SERVICE_PARAMS, settingsType: "management" });
    expect(result.properties?.settings?.["management.api.portal"]).toBe("https://portal.azure.com");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "0" })
        : json(SETTINGS_COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tenantSettingsListByService(SERVICE_PARAMS)).resolves.toEqual(SETTINGS_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ServiceUnavailable", message: "down" } }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .tenantSettingsGet({ ...SERVICE_PARAMS, settingsType: "namedValues" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.tenantSettingsGet({ ...SERVICE_PARAMS, settingsType: "management" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tenantSettingsListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SETTINGS_TEMPLATE, { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(`${SERVICE_PATH}/settings`)).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(SETTINGS_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.tenantSettingsListByService(SERVICE_PARAMS)).rejects.toThrow("CRLF");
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
      client.tenantSettingsListByService(SERVICE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_settings_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTINGS_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_settings_list_by_service");
    if (!tool) {
      throw new Error("tenant_settings_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, filter: "name eq 'x'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SETTINGS_COLLECTION));
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'x'");
  });

  test("tenant_settings_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tenant_settings_get", {
      ...SERVICE_PARAMS,
      settingsType: "unsupported",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_settings_get", {
      ...SERVICE_PARAMS,
      settingsType: "namedValues",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("tenant_settings_get forwards the settings type to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(MANAGEMENT_SETTING));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tenant_settings_get", {
      ...SERVICE_PARAMS,
      settingsType: "management",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${SETTINGS_PATH}/management`);
    expect(result.content[0]?.text).toBe(JSON.stringify(MANAGEMENT_SETTING));
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
