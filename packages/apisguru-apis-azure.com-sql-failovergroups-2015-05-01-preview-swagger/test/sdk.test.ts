import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FailoverGroup,
  type FailoverGroupListResult,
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

const GROUP: FailoverGroup = {
  id: "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/primary/failoverGroups/fg",
  name: "fg",
  type: "Microsoft.Sql/servers/failoverGroups",
  location: "Japan East",
  properties: {
    databases: [],
    partnerServers: [
      {
        id: "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/secondary",
        location: "Japan West",
        replicationRole: "Secondary",
      },
    ],
    readOnlyEndpoint: { failoverPolicy: "Disabled" },
    readWriteEndpoint: { failoverPolicy: "Automatic", failoverWithDataLossGracePeriodMinutes: 480 },
    replicationRole: "Primary",
    replicationState: "CATCH_UP",
  },
};

const LIST: FailoverGroupListResult = { value: [GROUP] };

const SCOPE = {
  subscriptionId: "sub",
  resourceGroupName: "Default",
  serverName: "primary",
};

const GROUP_PARAMS = { ...SCOPE, failoverGroupName: "fg" };

const GROUP_PATH =
  "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/primary/failoverGroups/fg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}/failover",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("failoverGroupsListByServer hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.failoverGroupsListByServer(SCOPE);
    expect(result).toEqual(LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/primary/failoverGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("failoverGroupsGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.failoverGroupsGet({
      subscriptionId: "sub id",
      resourceGroupName: "Default",
      serverName: "primary",
      failoverGroupName: "fg/one",
      apiVersion: "2015-05-01-preview",
    });
    expect(result).toEqual(GROUP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/Default/providers/Microsoft.Sql/servers/primary/failoverGroups/fg%2Fone"
    );
  });

  test("failoverGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new OrchidClient({ fetch });
    const body: FailoverGroup = {
      tags: { env: "test" },
      properties: {
        partnerServers: [{ id: "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/secondary" }],
        readWriteEndpoint: { failoverPolicy: "Automatic", failoverWithDataLossGracePeriodMinutes: 120 },
      },
    };
    const result = await client.failoverGroupsCreateOrUpdate({ ...GROUP_PARAMS, body });
    expect(result.name).toBe("fg");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("failoverGroupsUpdate issues PATCH with the update body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 202));
    const client = new OrchidClient({ fetch });
    await client.failoverGroupsUpdate({
      ...GROUP_PARAMS,
      body: { properties: { readWriteEndpoint: { failoverPolicy: "Manual" } } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { readWriteEndpoint: { failoverPolicy: "Manual" } } }));
  });

  test("failoverGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.failoverGroupsDelete(GROUP_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GROUP_PATH);
  });

  test("failoverGroupsFailover posts to the failover action", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch });
    const result = await client.failoverGroupsFailover(GROUP_PARAMS);
    expect(result).toEqual(GROUP);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GROUP_PATH}/failover`);
  });

  test("failoverGroupsForceFailoverAllowDataLoss posts to the force failover action", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch });
    await client.failoverGroupsForceFailoverAllowDataLoss(GROUP_PARAMS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GROUP_PATH}/forceFailoverAllowDataLoss`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.failoverGroupsGet(GROUP_PARAMS)).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.failoverGroupsListByServer(SCOPE).catch((err: unknown) => err);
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
    await expect(client.failoverGroupsListByServer(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.failoverGroupsListByServer(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
    expect(() => client.failoverGroupsGet({ ...GROUP_PARAMS, serverName: "" })).toThrow(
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
    await expect(client.failoverGroupsListByServer(SCOPE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("failover_groups_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "failover_groups_list_by_server");
    if (!tool) {
      throw new Error("failover_groups_list_by_server tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST));
  });

  test("failover_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("failover_groups_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("failover_groups_get", GROUP_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("failover_groups_create_or_update forwards the body and returns data", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const body = {
      properties: {
        partnerServers: [{ id: "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/secondary" }],
        readWriteEndpoint: { failoverPolicy: "Automatic", failoverWithDataLossGracePeriodMinutes: 60 },
      },
    };
    const ok = await server.callTool("failover_groups_create_or_update", { ...GROUP_PARAMS, body });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GROUP));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("failover_groups_update rejects an invalid failover policy", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GROUP)).fetch }));
    const result = await server.callTool("failover_groups_update", {
      ...GROUP_PARAMS,
      body: { properties: { readWriteEndpoint: { failoverPolicy: "Sometimes" } } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("failover_groups_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("failover_groups_delete", GROUP_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("failover action tools call the matching SDK methods", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const planned = await server.callTool("failover_groups_failover", GROUP_PARAMS);
    expect(planned.isError).toBeUndefined();
    const forced = await server.callTool("failover_groups_force_failover_allow_data_loss", GROUP_PARAMS);
    expect(forced.isError).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${GROUP_PATH}/failover`,
      `${GROUP_PATH}/forceFailoverAllowDataLoss`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });
});
