import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  operationOf,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const PATH_VALUES: Readonly<Record<string, string>> = {
  service_id: "pipedrive",
  application_id: "app-1",
  unified_api: "crm",
  consumer_id: "c1",
  resource: "leads",
  target_field_id: "hris+employees+field",
};

const EXTRA_PARAMS: Readonly<Record<string, Record<string, string>>> = {
  connectionsAuthorize: { state: "s-1", redirectUri: "https://example.com/cb" },
  connectionsCallback: { state: "s-1", code: "code-1" },
  connectionsRevoke: { state: "s-1", redirectUri: "https://example.com/cb" },
  consumerRequestCountsAll: {
    startDatetime: "2021-05-01T00:00:00.000Z",
    endDatetime: "2021-05-30T00:00:00.000Z",
  },
};

function camel(name: string): string {
  return name.replace(/_([a-z])/g, (_match, char: string) => char.toUpperCase());
}

/** Parameters that make any operation of the table callable. */
function paramsFor(operationId: string, path: string, method: string): Record<string, unknown> {
  const params: Record<string, unknown> = { ...EXTRA_PARAMS[operationId] };
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    params[camel(name)] = PATH_VALUES[name] ?? "value";
  }
  if (method !== "GET") {
    params.body = { enabled: true };
  }
  return params;
}

function invoke(client: OrchidClient, operationId: string, params: Record<string, unknown>) {
  return operationOf(client, operationId).call(client, params);
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /vault/connections");
    expect(keys).toContain("POST /vault/sessions");
    expect(keys).toContain("DELETE /vault/consumers/{consumer_id}");
    expect(keys).toContain(
      "PATCH /vault/connections/{unified_api}/{service_id}/{resource}/config"
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.path.startsWith("/vault/")).toBe(true);
    }
  });

  test("every operation is a callable client method", () => {
    const client = new OrchidClient();
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof operationOf(client, entry.operationId)).toBe("function");
    }
  });

  test("every operation dispatches exactly one request with its method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch });
    for (const entry of SDK_ENDPOINTS) {
      await invoke(
        client,
        entry.operationId,
        paramsFor(entry.operationId, entry.path, entry.method)
      );
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    SDK_ENDPOINTS.forEach((entry, index) => {
      const call = calls[index];
      expect(call?.method).toBe(entry.method);
      const expected = entry.path.replace(/\{([^}]+)\}/g, (_match, name: string) =>
        encodeURIComponent(PATH_VALUES[name] ?? "value")
      );
      expect(new URL(call?.url ?? "").pathname).toBe(expected);
    });
  });

  test("an unknown operation id is refused", () => {
    expect(() => operationOf(new OrchidClient(), "doesNotExist")).toThrow("Unknown operation");
  });
});

describe("OrchidClient", () => {
  test("connectionsAll sends filters and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
    });
    const result = await client.connectionsAll({ api: "crm", configured: true });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/vault/connections");
    expect(url.searchParams.get("api")).toBe("crm");
    expect(url.searchParams.get("configured")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "crm+salesforce" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const connection = await client.connectionsOne({ unifiedApi: "crm", serviceId: "sales/force" });
    expect(connection.data).toEqual({ id: "crm+salesforce" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/vault/connections/crm/sales%2Fforce");
  });

  test("write operations send JSON bodies with the right methods", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { enabled: true } }));
    const client = new OrchidClient({ fetch });
    await client.connectionsUpdate({
      unifiedApi: "crm",
      serviceId: "pipedrive",
      body: { enabled: true },
    });
    await client.connectionsAdd({
      unifiedApi: "crm",
      serviceId: "pipedrive",
      body: { enabled: true },
    });
    await client.connectionsImport({
      unifiedApi: "crm",
      serviceId: "pipedrive",
      body: { credentials: { refresh_token: "r" } },
    });
    await client.customMappingsAdd({
      unifiedApi: "hris",
      serviceId: "bamboohr",
      targetFieldId: "hris+employees+first_aid_training",
      body: { value: "$.root.training.first_aid" },
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST", "POST", "POST"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ value: "$.root.training.first_aid" });
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/vault/custom-mappings/hris/bamboohr/hris%2Bemployees%2Bfirst_aid_training"
    );
  });

  test("spaceDelimited scope is joined and deepObject filters are expanded", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.connectionsAuthorize({
      serviceId: "pipedrive",
      applicationId: "app-1",
      state: "s-1",
      redirectUri: "https://example.com/integrations",
      scope: ["openid", "leads:write"],
    });
    await client.logsAll({ filter: { connector_id: "crm+salesforce", status_code: 201 }, limit: 5 });
    const authorizeUrl = new URL(calls[0]?.url ?? "");
    expect(authorizeUrl.pathname).toBe("/vault/authorize/pipedrive/app-1");
    expect(authorizeUrl.searchParams.get("scope")).toBe("openid leads:write");
    expect(authorizeUrl.searchParams.get("redirect_uri")).toBe("https://example.com/integrations");
    const logsUrl = new URL(calls[1]?.url ?? "");
    expect(logsUrl.searchParams.get("filter[connector_id]")).toBe("crm+salesforce");
    expect(logsUrl.searchParams.get("filter[status_code]")).toBe("201");
    expect(logsUrl.searchParams.get("limit")).toBe("5");
  });

  test("sessionsCreate posts an optional body and returns the session", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { session_uri: "https://vault.test/s/1", session_token: "tok" } })
    );
    const client = new OrchidClient({ fetch });
    const session = await client.sessionsCreate({ body: { redirect_uri: "https://app.test" } });
    expect(session.data).toEqual({ session_uri: "https://vault.test/s/1", session_token: "tok" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ redirect_uri: "https://app.test" });

    const empty = mockFetch(() => json({ data: {} }));
    await new OrchidClient({ fetch: empty.fetch }).sessionsCreate();
    expect(empty.calls[0]?.body).toBeNull();
  });

  test("consumer stats forward datetime bounds and delete uses the consumer path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { aggregated_request_count: 40 } }));
    const client = new OrchidClient({ fetch });
    await client.consumerRequestCountsAll({
      consumerId: "test_user_id",
      startDatetime: "2021-05-01T12:00:00.000Z",
      endDatetime: "2021-05-30T12:00:00.000Z",
    });
    await client.consumersDelete({ consumerId: "test_user_id" });
    const statsUrl = new URL(calls[0]?.url ?? "");
    expect(statsUrl.pathname).toBe("/vault/consumers/test_user_id/stats");
    expect(statsUrl.searchParams.get("start_datetime")).toBe("2021-05-01T12:00:00.000Z");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/vault/consumers/test_user_id");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.logsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.consumersOne({ consumerId: "c1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.connectionsAll()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.logsAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, bad protocols and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/vault/consumers/{consumer_id}")).toThrow(
      "Missing path parameter: consumer_id"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({ data: [] })).fetch,
      apiKey: "abc\r\nX-Evil: 1",
    });
    await expect(injected.connectionsAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const ids = MCP_TOOLS.map((tool) => tool.operationId);
    expect(ids).toContain("connectionsAll");
    expect(ids).toContain("sessionsCreate");
    expect(new Set(MCP_TOOLS.map((tool) => tool.path)).size).toBeGreaterThan(10);
  });

  test("every tool handler executes its SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "crm+pipedrive" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const entry of SDK_ENDPOINTS) {
      const name = entry.operationId.replace(/[A-Z]/g, (_char) => `_${_char.toLowerCase()}`);
      const params = paramsFor(entry.operationId, entry.path, entry.method);
      delete params.body;
      const result = await server.callTool(name, params);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("connections_one handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { id: "crm+pipedrive" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "connections_one");
    if (!tool) {
      throw new Error("connections_one tool missing");
    }
    const result = await tool.handler({ unifiedApi: "crm", serviceId: "pipedrive" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "crm+pipedrive" } }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("consumers_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("consumers_one", { consumerId: "c1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
    expect(server.name).toBe("apisguru-apis-apideck.com-vault-10.0.0-openapi");
    expect(server.version).toBe("10.0.0");
  });
});
