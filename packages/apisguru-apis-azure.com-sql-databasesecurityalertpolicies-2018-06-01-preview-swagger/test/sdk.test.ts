import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DATABASE_BASE_PATH,
  OrchidClient,
  POLICY_BASE_PATH,
  SDK_ENDPOINTS,
  createClient,
  type DatabaseSecurityAlertListResult,
  type DatabaseSecurityAlertPolicy,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "sqlserver-rg";
const SERVER_NAME = "sqlserver-1";
const DATABASE_NAME = "testdb";
const POLICY_NAME = "default";
const API_VERSION = "2018-06-01-preview";

const DATABASE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/databases/${DATABASE_NAME}/securityAlertPolicies`;
const POLICY_PATH = `${DATABASE_PATH}/${POLICY_NAME}`;

const POLICY: DatabaseSecurityAlertPolicy = {
  id: "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/sqlserver-rg/providers/Microsoft.Sql/servers/sqlserver-1/databases/testdb/securityAlertPolicies/default",
  name: "default",
  type: "Microsoft.Sql/servers/databases/securityAlertPolicies",
  properties: {
    creationTime: "2018-10-08T00:00:00Z",
    disabledAlerts: ["Usage_Anomaly"],
    emailAccountAdmins: true,
    emailAddresses: ["test@example.com"],
    retentionDays: 0,
    state: "Enabled",
    storageAccountAccessKey: "",
  },
};

const POLICY_LIST: DatabaseSecurityAlertListResult = {
  value: [POLICY],
  nextLink: "https://management.azure.com/next-page",
};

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

const DATABASE_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  databaseName: DATABASE_NAME,
} as const;

const POLICY_PARAMS = { ...DATABASE_PARAMS, securityAlertPolicyName: POLICY_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${DATABASE_BASE_PATH}`,
      `GET ${POLICY_BASE_PATH}`,
      `PUT ${POLICY_BASE_PATH}`,
    ]);
    expect(DATABASE_BASE_PATH).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/securityAlertPolicies"
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(3);
  });
});

describe("OrchidClient", () => {
  test("listByDatabase hits the collection path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByDatabase(DATABASE_PARAMS);
    expect(result).toEqual(POLICY_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DATABASE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates every path parameter and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(POLICY_PARAMS, { apiVersion: "2017-03-01-preview" });
    expect(result.properties?.state).toBe("Enabled");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends the policy as a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body: DatabaseSecurityAlertPolicy = {
      properties: { state: "Enabled", emailAccountAdmins: true, retentionDays: 6 },
    };
    const created = await client.createOrUpdate(POLICY_PARAMS, body);
    expect(created.name).toBe(POLICY_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(POLICY_PARAMS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByDatabase(DATABASE_PARAMS).catch((err: unknown) => err);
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
    await expect(client.get(POLICY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByDatabase(DATABASE_PARAMS)).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/policies")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByDatabase(DATABASE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(POLICY_PARAMS);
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

  test("list_by_database handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(POLICY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "database_security_alert_policies_list_by_database");
    if (!tool) {
      throw new Error("list_by_database tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_LIST));
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("database_security_alert_policies_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
      securityAlertPolicyName: "not-default",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("database_security_alert_policies_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
      securityAlertPolicyName: POLICY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update round-trips through the SDK with the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("database_security_alert_policies_create_or_update", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
      securityAlertPolicyName: POLICY_NAME,
      parameters: { properties: { state: "Disabled", emailAddresses: ["ops@example.com"], retentionDays: 3 } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(POLICY_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.state).toBe("Disabled");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
