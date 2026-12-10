import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOCATION,
  OPERATIONS,
  REGISTRATION,
  REGISTRATION_LIST,
  REGISTRATION_NAME,
  REGISTRATION_PATH,
  RESOURCE_GROUP,
  SQL_SERVER,
  SQL_SERVER_LIST,
  SQL_SERVER_NAME,
  SQL_SERVER_PATH,
  SUB_ID,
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

const REGISTRATIONS_COLLECTION = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations`;
const REGISTRATION_TEMPLATE = `${REGISTRATIONS_COLLECTION}/{sqlServerRegistrationName}`;
const SQL_SERVER_TEMPLATE = `${REGISTRATION_TEMPLATE}/sqlServers/{sqlServerName}`;

const REGISTRATION_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  sqlServerRegistrationName: REGISTRATION_NAME,
} as const;
const SQL_SERVER_PARAMS = { ...REGISTRATION_PARAMS, sqlServerName: SQL_SERVER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.AzureData/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AzureData/sqlServerRegistrations",
      `GET ${REGISTRATIONS_COLLECTION}`,
      `DELETE ${REGISTRATION_TEMPLATE}`,
      `GET ${REGISTRATION_TEMPLATE}`,
      `PATCH ${REGISTRATION_TEMPLATE}`,
      `PUT ${REGISTRATION_TEMPLATE}`,
      `GET ${REGISTRATION_TEMPLATE}/sqlServers`,
      `DELETE ${SQL_SERVER_TEMPLATE}`,
      `GET ${SQL_SERVER_TEMPLATE}`,
      `PUT ${SQL_SERVER_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.AzureData/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listRegistrations scopes to the subscription collection", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRATION_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listRegistrations();
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.AzureData/sqlServerRegistrations`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("listRegistrationsByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRATION_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listRegistrationsByResourceGroup(RESOURCE_GROUP);
    expect(result.value?.[0]?.name).toBe(REGISTRATION_NAME);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AzureData/sqlServerRegistrations`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("getRegistration resolves the registration path", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRATION));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getRegistration(REGISTRATION_PARAMS);
    expect(result.location).toBe(LOCATION);
    expect(calls[0]?.url.pathname).toBe(REGISTRATION_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateRegistration sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRATION, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateRegistration(REGISTRATION_PARAMS, {
      location: LOCATION,
      tags: { env: "test" },
    });
    expect(created.name).toBe(REGISTRATION_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: LOCATION, tags: { env: "test" } });
  });

  test("updateRegistration uses PATCH and deleteRegistration tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(REGISTRATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateRegistration(REGISTRATION_PARAMS, { tags: { a: "b" } });
    expect(updated.tags).toEqual({ mytag: "myval" });
    const deleted = await client.deleteRegistration(REGISTRATION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("listSqlServers forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SQL_SERVER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listSqlServers({ ...REGISTRATION_PARAMS, expand: "properties" });
    expect(result.value?.[0]?.name).toBe(SQL_SERVER_NAME);
    expect(calls[0]?.url.pathname).toBe(`${REGISTRATION_PATH}/sqlServers`);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("properties");
  });

  test("getSqlServer, createOrUpdateSqlServer and deleteSqlServer hit the SQL server path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SQL_SERVER)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getSqlServer(SQL_SERVER_PARAMS);
    expect(fetched.properties?.cores).toBe(8);
    const created = await client.createOrUpdateSqlServer(SQL_SERVER_PARAMS, {
      properties: { cores: 4, edition: "Latin" },
    });
    expect(created.id).toBe(SQL_SERVER_PATH);
    await client.deleteSqlServer(SQL_SERVER_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SQL_SERVER_PATH}`,
      `PUT ${SQL_SERVER_PATH}`,
      `DELETE ${SQL_SERVER_PATH}`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { cores: 4, edition: "Latin" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(REGISTRATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRegistration(REGISTRATION_PARAMS)).resolves.toEqual(REGISTRATION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getRegistration(REGISTRATION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRegistrations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(REGISTRATION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getRegistration(REGISTRATION_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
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

  test("sql_server_registrations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(REGISTRATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "sql_server_registrations_list");
    if (!tool) {
      throw new Error("sql_server_registrations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(REGISTRATION_LIST));
  });

  test("sql_server_registrations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("sql_server_registrations_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      sqlServerRegistrationName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sql_server_registrations_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      sqlServerRegistrationName: REGISTRATION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete registration round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(REGISTRATION)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      sqlServerRegistrationName: REGISTRATION_NAME,
    };
    const created = await server.callTool("sql_server_registrations_create_or_update", {
      ...base,
      registration: { location: LOCATION, tags: { mytag: "myval" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(REGISTRATION_NAME);
    const updated = await server.callTool("sql_server_registrations_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("sql_server_registrations_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("sql server tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SQL_SERVER_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      sqlServerRegistrationName: REGISTRATION_NAME,
      sqlServerName: SQL_SERVER_NAME,
    };
    const listed = await server.callTool("sql_servers_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      sqlServerRegistrationName: REGISTRATION_NAME,
      expand: "properties",
    });
    expect(listed.isError).toBeUndefined();
    const fetched = await server.callTool("sql_servers_get", base);
    expect(fetched.isError).toBeUndefined();
    const created = await server.callTool("sql_servers_create_or_update", {
      ...base,
      sqlServer: { properties: { cores: 8 } },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("sql_servers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${REGISTRATION_PATH}/sqlServers`,
      `GET ${SQL_SERVER_PATH}`,
      `PUT ${SQL_SERVER_PATH}`,
      `DELETE ${SQL_SERVER_PATH}`,
    ]);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("properties");
  });

  test("operations_list tool reads the provider operations endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.AzureData/operations");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
