import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiEntity,
  type ApisCollection,
  type Connection,
  type ConsentLinkPayload,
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
    calls.push({
      url: url.toString(),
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

const API_ENTITY: ApiEntity = {
  location: "westus",
  name: "connector",
  properties: { name: "connector", protocols: ["http"], runtimeUrls: ["https://runtime.example"] },
};

const APIS_COLLECTION: ApisCollection = { nextLink: "next", value: [API_ENTITY] };

const CONNECTION: Connection = {
  location: "westus",
  name: "conn",
  properties: {
    displayName: "My connection",
    statuses: [{ location: "westus", properties: { status: "Connected" } }],
  },
};

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", connectionName: "conn" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis/{apiName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/confirmConsentCode",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConnectionKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("managedApisList hits the managed APIs path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(APIS_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.managedApisList({ subscriptionId: "sub", location: "westus" });
    expect(result).toEqual(APIS_COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Web/locations/westus/managedApis"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-08-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managedApisGet interpolates and encodes path params plus the export flag", async () => {
    const { fetch, calls } = mockFetch(() => json(API_ENTITY));
    const client = createClient({ fetch });
    const result = await client.managedApisGet({
      subscriptionId: "sub id",
      location: "west us",
      apiName: "some/api",
      export: true,
    });
    expect(result).toEqual(API_ENTITY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Web/locations/west%20us/managedApis/some%2Fapi"
    );
    expect(url.searchParams.get("export")).toBe("true");
  });

  test("connectionsList forwards $top and $filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONNECTION] }));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionsList({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      top: 10,
      filter: "name eq 'conn'",
    });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/connections"
    );
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$filter")).toBe("name eq 'conn'");
  });

  test("connectionsGet uses GET on the connection path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.connectionsGet(SCOPE);
    expect(result).toEqual(CONNECTION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/connections/conn"
    );
  });

  test("connectionsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionsCreateOrUpdate(SCOPE, CONNECTION);
    expect(result.name).toBe("conn");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION);
  });

  test("connectionsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionsDelete(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("confirmConsentCode and listConnectionKeys POST their payloads", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(CONNECTION)
        : json({ connectionKey: "key", parameterValues: { token: { value: "abc" } } })
    );
    const client = new OrchidClient({ fetch });
    const confirmed = await client.connectionsConfirmConsentCode(SCOPE, {
      location: "westus",
      properties: { code: "123", principalType: "ActiveDirectory" },
    });
    expect(confirmed.name).toBe("conn");
    const secrets = await client.connectionsListConnectionKeys(SCOPE, {
      location: "westus",
      properties: { validityTimeSpan: "1:00:00" },
    });
    expect(secrets.connectionKey).toBe("key");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/confirmConsentCode")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/listConnectionKeys")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}").properties.validityTimeSpan).toBe("1:00:00");
  });

  test("listConsentLinks returns the consent link payload", async () => {
    const payload: ConsentLinkPayload = {
      value: [{ displayName: "login", status: "Unauthenticated" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.connectionsListConsentLinks(SCOPE, {
      location: "westus",
      properties: { parameters: [{ parameterName: "login", principalType: "MicrosoftAccount" }] },
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listConsentLinks")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.connectionsGet(SCOPE)).resolves.toEqual(CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .connectionsList({ subscriptionId: "s", resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.connectionsGet(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.connectionsGet(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Web/connections")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.connectionsGet({ ...SCOPE, connectionName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.connectionsGet(SCOPE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("managed_apis_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(APIS_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_apis_list");
    if (!tool) {
      throw new Error("managed_apis_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(APIS_COLLECTION));
  });

  test("connections_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("connections_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("connections_get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("connections_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "connections_delete");
    if (!tool) {
      throw new Error("connections_delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("connections_create_or_update returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(CONNECTION)).fetch })
    );
    const ok = await server.callTool("connections_create_or_update", {
      ...SCOPE,
      connection: { location: "westus", properties: { displayName: "My connection" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CONNECTION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
