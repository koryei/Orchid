import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BackupLongTermRetentionPolicy,
  type DatabaseScope,
  type FetchLike,
  type PolicyScope,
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
    calls.push({
      url: url.toString(),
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

const scope: DatabaseScope = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "longtermretentiontest-1234",
  serverName: "longtermretentiontest-5678",
  databaseName: "longtermretentiontest-9012",
};

const policyScope: PolicyScope = { ...scope, backupLongTermRetentionPolicyName: "Default" };

const policy: BackupLongTermRetentionPolicy = {
  id: "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/longtermretentiontest-1234/providers/Microsoft.Sql/servers/longtermretentiontest-5678/databases/longtermretentiontest-9012/backupLongTermRetentionPolicies/Default",
  location: "Japan East",
  name: "Default",
  type: "Microsoft.Sql/servers/databases/backupLongTermRetentionPolicies",
  properties: {
    recoveryServicesBackupPolicyResourceId:
      "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/longtermretentionvaulttest-1234/providers/Microsoft.RecoveryServices/vaults/testVaultabc/backupPolicies/testPolicyxyz",
    state: "Enabled",
  },
};

const policyProperties = {
  recoveryServicesBackupPolicyResourceId: policy.properties?.recoveryServicesBackupPolicyResourceId ?? "",
  state: "Enabled" as const,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{backupLongTermRetentionPolicyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{backupLongTermRetentionPolicyName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByDatabase expands path params and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [policy] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listByDatabase(scope);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/longtermretentiontest-1234/providers/Microsoft.Sql/servers/longtermretentiontest-5678/databases/longtermretentiontest-9012/backupLongTermRetentionPolicies"
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get targets the named policy item", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = createClient({ fetch });
    const result = await client.get(policyScope);
    expect(result.name).toBe("Default");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/backupLongTermRetentionPolicies/Default")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate(policyScope, {
      location: "Japan East",
      properties: policyProperties,
    });
    expect(result.properties?.state).toBe("Enabled");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "Japan East",
      properties: policyProperties,
    });
  });

  test("custom apiVersion and baseUrl are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/arm/",
      apiVersion: "2020-01-01",
    });
    await client.listByDatabase(scope);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith("/arm/subscriptions/")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("async getAccessToken is awaited per request", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.get(policyScope);
    await client.get(policyScope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(policy)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(policyScope)).resolves.toMatchObject({ name: "Default" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(policyScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listByDatabase(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get(policyScope)).rejects.toThrow("Malformed JSON response");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    await expect(client.get({ ...policyScope, databaseName: "" })).rejects.toThrow(
      "Missing path parameter: databaseName"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects cross-origin base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.get(policyScope)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(policyScope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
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
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "backup_long_term_retention_policies_list_by_database"
    );
    if (!tool) {
      throw new Error("list_by_database tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("create_or_update handler forwards validated input to PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "backup_long_term_retention_policies_create_or_update"
    );
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const result = await tool.handler({ ...policyScope, properties: policyProperties });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.state).toBe("Enabled");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("backup_long_term_retention_policies_get", {
      subscriptionId: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backup_long_term_retention_policies_get", policyScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
