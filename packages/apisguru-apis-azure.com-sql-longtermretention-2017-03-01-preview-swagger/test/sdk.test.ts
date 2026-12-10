import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUB = "00000000-1111-2222-3333-444444444444";
const BACKUP = "55555555-6666-7777-8888-999999999999;131637960820000000";
const BACKUP_PATH = `/subscriptions/${SUB}/providers/Microsoft.Sql/locations/japaneast/longTermRetentionServers/testserver/longTermRetentionDatabases/testDatabase/longTermRetentionBackups/${BACKUP}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method and path", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups"
    );
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByLocation sends subscription, databaseState, onlyLatestPerDatabase and api-version", async () => {
    const payload = { value: [{ name: BACKUP, properties: { databaseName: "testDatabase" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listByLocation("japaneast", {
      onlyLatestPerDatabase: true,
      databaseState: "Live",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Sql/locations/japaneast/longTermRetentionBackups`
    );
    expect(url.searchParams.get("onlyLatestPerDatabase")).toBe("true");
    expect(url.searchParams.get("databaseState")).toBe("Live");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes path parameters and percent-encodes the backup name", async () => {
    const backup = { name: BACKUP, properties: { backupTime: "2017-09-06T08:00:00.000Z" } };
    const { fetch, calls } = mockFetch(() => json(backup));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.get("japaneast", "testserver", "testDatabase", BACKUP);
    expect(result).toEqual(backup);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BACKUP_PATH.replace(";", "%3B"));
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("delete issues a DELETE and resolves void on 202 Accepted", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.delete("japaneast", "testserver", "testDatabase", BACKUP)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BACKUP_PATH.replace(";", "%3B"));
  });

  test("createOrUpdatePolicy sends a JSON PUT body and returns the policy", async () => {
    const policy = { name: "default", properties: { monthlyRetention: "P1Y", weekOfYear: 5 } };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdatePolicy("resourceGroup", "testserver", "testDatabase", "default", {
      properties: { monthlyRetention: "P1Y", weekOfYear: 5 },
    });
    expect(result).toEqual(policy);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { monthlyRetention: "P1Y", weekOfYear: 5 },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/resourceGroup/providers/Microsoft.Sql/servers/testserver/databases/testDatabase/backupLongTermRetentionPolicies/default`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByResourceGroupLocation("rg", "japaneast")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicies("rg", "testserver", "testDatabase").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.getPolicy("rg", "testserver", "testDatabase", "default")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listByServer("japaneast", "testserver")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listByDatabase("japaneast", "srv", "db", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("requires a subscription id and rejects cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.listByLocation("japaneast")).toThrow("Missing subscriptionId");
    const unsafe = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => unsafe.buildUrl("/anything")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call", async () => {
    const backup = { name: BACKUP };
    const { fetch, calls } = mockFetch(() => json(backup));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "long_term_retention_backups_get");
    if (!tool) {
      throw new Error("long_term_retention_backups_get tool missing");
    }
    const result = await tool.handler({
      locationName: "japaneast",
      serverName: "testserver",
      databaseName: "testDatabase",
      backupName: BACKUP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(backup));
    expect(calls).toHaveLength(1);
  });

  test("policy update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("backup_long_term_retention_policies_create_or_update", {
      resourceGroupName: "rg",
      serverName: "testserver",
      databaseName: "testDatabase",
      policyName: "default",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("backup_long_term_retention_policies_create_or_update", {
      resourceGroupName: "rg",
      serverName: "testserver",
      databaseName: "testDatabase",
      policyName: "default",
      policy: { monthlyRetention: "P1Y" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("delete handler returns null on success and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const deleted = await server.callTool("long_term_retention_backups_delete_by_resource_group", {
      resourceGroupName: "rg",
      locationName: "japaneast",
      serverName: "testserver",
      databaseName: "testDatabase",
      backupName: BACKUP,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
