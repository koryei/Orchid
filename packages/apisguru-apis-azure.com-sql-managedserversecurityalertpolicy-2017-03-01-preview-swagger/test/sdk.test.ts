import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlManagedServerSecurityAlertPolicyClient,
  createClient,
  type FetchLike,
  type ManagedServerSecurityAlertPolicy,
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
const RESOURCE_GROUP = "securityalert-4799";
const INSTANCE = "securityalert-6440";
const REF = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  managedInstanceName: INSTANCE,
};
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/securityAlertPolicies";
const INSTANCE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/managedInstances/${INSTANCE}/securityAlertPolicies`;

const POLICY: ManagedServerSecurityAlertPolicy = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/managedInstances/${INSTANCE}`,
  name: "Default",
  type: "Microsoft.Sql/managedInstances/securityAlertPolicies",
  properties: {
    disabledAlerts: ["Access_Anomaly"],
    emailAccountAdmins: true,
    emailAddresses: ["test@microsoft.com"],
    retentionDays: 0,
    state: "Disabled",
    storageAccountAccessKey: "key",
    storageEndpoint: "https://mystorage.blob.core.windows.net",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_PATH}`,
      `GET ${TEMPLATE_PATH}/{securityAlertPolicyName}`,
      `PUT ${TEMPLATE_PATH}/{securityAlertPolicyName}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "ManagedServerSecurityAlertPolicies_ListByInstance",
      "ManagedServerSecurityAlertPolicies_Get",
      "ManagedServerSecurityAlertPolicies_CreateOrUpdate",
    ]);
  });
});

describe("SqlManagedServerSecurityAlertPolicyClient", () => {
  test("listByInstance targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [POLICY], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlManagedServerSecurityAlertPolicyClient({ fetch, token: "secret-token" });
    const result = await client.listByInstance(REF);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(INSTANCE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get appends the policy name segment", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    const result = await client.get(REF, "Default");
    expect(result).toEqual(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${INSTANCE_PATH}/Default`);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("createOrUpdate sends a JSON body via PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(REF, "Default", POLICY);
    expect(result).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(POLICY);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [POLICY] })
    );
    const client = new SqlManagedServerSecurityAlertPolicyClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listByInstance(REF)).resolves.toEqual({ value: [POLICY] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlManagedServerSecurityAlertPolicyClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.get(REF, "Default").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SqlManagedServerSecurityAlertPolicyClient({
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(
      traversal.get({ ...REF, managedInstanceName: ".." }, "Default")
    ).rejects.toThrow("Path traversal segment rejected");

    const missing = new SqlManagedServerSecurityAlertPolicyClient({
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(
      missing.listByInstance({ ...REF, resourceGroupName: "" })
    ).rejects.toThrow("Missing path parameter: resourceGroupName");

    const malformed = new SqlManagedServerSecurityAlertPolicyClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByInstance(REF)).rejects.toThrow("Malformed JSON response");

    expect(
      () => new SqlManagedServerSecurityAlertPolicyClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const client = new SqlManagedServerSecurityAlertPolicyClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listByInstance(REF)).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("list_by_instance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Default" }] }));
    const tools = createMcpTools(new SqlManagedServerSecurityAlertPolicyClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "managed_server_security_alert_policies_list_by_instance"
    );
    if (!tool) {
      throw new Error("list_by_instance tool missing");
    }
    const result = await tool.handler(REF);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"Default\"}]}");
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlManagedServerSecurityAlertPolicyClient({ fetch }));
    const invalid = await server.callTool("managed_server_security_alert_policies_get", {
      ...REF,
      securityAlertPolicyName: "NotDefault",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_server_security_alert_policies_get", {
      ...REF,
      securityAlertPolicyName: "Default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new SqlManagedServerSecurityAlertPolicyClient({ fetch }));
    const result = await server.callTool("managed_server_security_alert_policies_create_or_update", {
      ...REF,
      securityAlertPolicyName: "Default",
      body: { properties: { state: "Enabled" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: "Enabled" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
