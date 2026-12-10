import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedDatabaseSecurityAlertPoliciesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedDatabaseSecurityAlertPolicy,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "securityalert-6852";
const MANAGED_INSTANCE = "securityalert-2080";
const DATABASE = "testdb";
const POLICY = "default";
const DATABASE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/securityAlertPolicies";
const POLICY_TEMPLATE = `${DATABASE_TEMPLATE}/{securityAlertPolicyName}`;
const DATABASE_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/managedInstances/${MANAGED_INSTANCE}/databases/${DATABASE}/securityAlertPolicies`;
const POLICY_PATH = `${DATABASE_BASE}/${POLICY}`;

const scope = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  managedInstanceName: MANAGED_INSTANCE,
  databaseName: DATABASE,
};

const policy: ManagedDatabaseSecurityAlertPolicy = {
  id: POLICY_PATH,
  name: POLICY,
  type: "Microsoft.Sql/managedInstances/databases/securityAlertPolicies",
  properties: {
    disabledAlerts: ["Usage_Anomaly"],
    emailAccountAdmins: true,
    emailAddresses: ["test@microsoft.com"],
    retentionDays: 0,
    state: "Enabled",
    storageAccountAccessKey: "",
    storageEndpoint: "",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${DATABASE_TEMPLATE}`,
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagedDatabaseSecurityAlertPoliciesClient", () => {
  test("listByDatabase targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [policy], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagedDatabaseSecurityAlertPoliciesClient({
      fetch,
      token: "secret-token",
    });
    const result = await client.listByDatabase(scope);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(DATABASE_BASE);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get encodes every path segment of the policy scope", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = createClient({ fetch });
    const result = await client.get({ ...scope, securityAlertPolicyName: POLICY });
    expect(result).toEqual(policy);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("createOrUpdate sends a JSON body with PUT and returns the decoded policy", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(
      { ...scope, securityAlertPolicyName: POLICY },
      { properties: { state: "Enabled", emailAccountAdmins: true } }
    );
    expect(result).toEqual(policy);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { state: "Enabled", emailAccountAdmins: true },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [policy] })
    );
    const client = new ManagedDatabaseSecurityAlertPoliciesClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listByDatabase(scope)).resolves.toEqual({ value: [policy] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ManagedDatabaseSecurityAlertPoliciesClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listByDatabase(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json(policy)).fetch });
    await expect(traversal.get({ ...scope, securityAlertPolicyName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(
      traversal.get({ ...scope, databaseName: "", securityAlertPolicyName: POLICY })
    ).rejects.toThrow("Missing path parameter: databaseName");

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByDatabase(scope)).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const crlf = createClient({
      fetch: mockFetch(() => json(policy)).fetch,
      headers: { "X-Test": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(crlf.listByDatabase(scope)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_database handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [policy] }));
    const tools = createMcpTools(new ManagedDatabaseSecurityAlertPoliciesClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "managed_database_security_alert_policies_list_by_database"
    );
    if (!tool) {
      throw new Error("list_by_database tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [policy] }));
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ManagedDatabaseSecurityAlertPoliciesClient({ fetch }));
    const invalid = await server.callTool("managed_database_security_alert_policies_get", {
      ...scope,
      securityAlertPolicyName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_database_security_alert_policies_get", {
      ...scope,
      securityAlertPolicyName: POLICY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const server = createMcpServer(new ManagedDatabaseSecurityAlertPoliciesClient({ fetch }));
    const result = await server.callTool(
      "managed_database_security_alert_policies_create_or_update",
      {
        ...scope,
        securityAlertPolicyName: POLICY,
        body: { properties: { state: "Disabled" } },
      }
    );
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: "Disabled" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
