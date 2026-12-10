import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ShortTermRetentionPoliciesClient,
  createClient,
  type BackupShortTermRetentionPolicy,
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
const RESOURCE_GROUP = "Default-SQL-SouthEastAsia";
const SERVER = "testsvr";
const DATABASE = "testdb";
const POLICY = "default" as const;

const TEMPLATE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupShortTermRetentionPolicies";
const PREFIX = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DATABASE}/backupShortTermRetentionPolicies`;

const policy: BackupShortTermRetentionPolicy = {
  id: `${PREFIX}/default`,
  name: "default",
  type: "Microsoft.Sql/locations/servers/databases/backupShortTermRetentionPolicies",
  properties: { retentionDays: 14 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_PREFIX}`,
      `GET ${TEMPLATE_PREFIX}/{policyName}`,
      `PATCH ${TEMPLATE_PREFIX}/{policyName}`,
      `PUT ${TEMPLATE_PREFIX}/{policyName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ShortTermRetentionPoliciesClient", () => {
  test("listByDatabase targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [policy], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ShortTermRetentionPoliciesClient({ fetch, token: "secret-token" });
    const result = await client.listByDatabase(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(PREFIX);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get builds the policy path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = createClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, POLICY);
    expect(result).toEqual(policy);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PREFIX}/default`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("update sends a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new ShortTermRetentionPoliciesClient({ fetch });
    const updated = await client.update(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, POLICY, {
      properties: { retentionDays: 14 },
    });
    expect(updated).toEqual(policy);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { retentionDays: 14 } });
  });

  test("createOrUpdate sends a PUT and resolves on 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, POLICY, policy);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PREFIX}/default`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(policy);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(policy)
    );
    const client = new ShortTermRetentionPoliciesClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.get(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, POLICY)).resolves.toEqual(policy);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ShortTermRetentionPoliciesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listByDatabase(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.get(SUBSCRIPTION, RESOURCE_GROUP, "..", DATABASE, POLICY)
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listByDatabase(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE)
    ).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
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

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [policy] }));
    const tools = createMcpTools(new ShortTermRetentionPoliciesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_short_term_retention_policies_list_by_database");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [policy] }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ShortTermRetentionPoliciesClient({ fetch }));
    const invalid = await server.callTool("backup_short_term_retention_policies_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      policyName: POLICY,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backup_short_term_retention_policies_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      policyName: POLICY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const server = createMcpServer(new ShortTermRetentionPoliciesClient({ fetch }));
    const result = await server.callTool("backup_short_term_retention_policies_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      policyName: POLICY,
      body: { properties: { retentionDays: 14 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { retentionDays: 14 } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
