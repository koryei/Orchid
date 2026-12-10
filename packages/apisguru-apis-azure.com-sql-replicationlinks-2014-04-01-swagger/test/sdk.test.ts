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
}

const SCOPE = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "sqlcrudtest-4799",
  serverName: "sqlcrudtest-6440",
  databaseName: "testdb",
};

const LINK_SCOPE = { ...SCOPE, linkId: "5b301b68-03f6-4b26-b0f4-73ebb8634238" };

const LINK = {
  id: `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/databases/${SCOPE.databaseName}/replicationLinks/${LINK_SCOPE.linkId}`,
  location: "Japan East",
  name: LINK_SCOPE.linkId,
  properties: {
    isTerminationAllowed: true,
    partnerDatabase: "testdb",
    partnerLocation: "Japan East",
    partnerRole: "Primary",
    partnerServer: "sqlcrudtest-5961",
    percentComplete: 100,
    replicationMode: "ASYNC",
    replicationState: "CATCH_UP",
    role: "Secondary",
    startTime: "2017-02-10T01:44:27.117",
  },
  type: "Microsoft.Sql/servers/databases/replicationLinks",
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}/failover",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}/forceFailoverAllowDataLoss",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listReplicationLinks hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [LINK] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listReplicationLinks(SCOPE);
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/databases/${SCOPE.databaseName}/replicationLinks`
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getReplicationLink decodes a link and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK));
    const client = createClient({ fetch, accessToken: "token-value" });
    const link = await client.getReplicationLink(LINK_SCOPE);
    expect(link.name).toBe(LINK_SCOPE.linkId);
    expect(link.properties?.replicationState).toBe("CATCH_UP");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/replicationLinks/${LINK_SCOPE.linkId}`)).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("deleteReplicationLink issues DELETE and tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteReplicationLink(LINK_SCOPE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("failover and force failover post to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const client = new OrchidClient({ fetch });
    await client.failoverReplicationLink(LINK_SCOPE);
    await client.failoverAllowDataLossReplicationLink(LINK_SCOPE);
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/failover")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/forceFailoverAllowDataLoss")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReplicationLinks(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getReplicationLink(LINK_SCOPE).catch((err: unknown) => err);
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
    await expect(client.listReplicationLinks(SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReplicationLink(LINK_SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listReplicationLinks(SCOPE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal in parameters", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listReplicationLinks({ ...SCOPE, databaseName: "../escape" })
    ).rejects.toThrow("Invalid path parameter");
    await expect(
      client.listReplicationLinks({ ...SCOPE, subscriptionId: "" })
    ).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listReplicationLinks(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [LINK] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "replication_links_list_by_database");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("failover handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "conflict" }, 409));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("replication_links_failover", { ...LINK_SCOPE, linkId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("replication_links_failover", LINK_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("delete handler returns an ok result on 200", async () => {
    const { fetch } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("replication_links_delete", LINK_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
