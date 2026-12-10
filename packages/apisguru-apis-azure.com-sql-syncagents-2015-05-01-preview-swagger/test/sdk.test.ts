import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SyncAgentsClient,
  createClient,
  type FetchLike,
  type SyncAgent,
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
const RESOURCE_GROUP = "syncagentcrud-65440";
const SERVER_NAME = "syncagentcrud-8475";
const AGENT_NAME = "syncagentcrud-3187";
const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
};
const AGENT_SCOPE = { ...SCOPE, syncAgentName: AGENT_NAME };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const base = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/syncAgents`;
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${base}`,
      `DELETE ${base}/{syncAgentName}`,
      `GET ${base}/{syncAgentName}`,
      `PUT ${base}/{syncAgentName}`,
      `POST ${base}/{syncAgentName}/generateKey`,
      `GET ${base}/{syncAgentName}/linkedDatabases`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SyncAgentsClient", () => {
  test("listByServer targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: "agent-1", name: "syncagent" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SyncAgentsClient({ fetch, token: "secret-token" });
    const result = await client.listByServer(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/syncAgents`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get resolves a single sync agent and generateKey posts to the key endpoint", async () => {
    const agent: SyncAgent = {
      id: "agent-1",
      name: "syncagent",
      type: "Microsoft.Sql/servers/syncAgents",
      properties: { state: "NeverConnected", version: "4.2.0.0", isUpToDate: true },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(agent) : json({ syncAgentKey: "key-part-one:key-part-two" })
    );
    const client = createClient({ fetch });
    const fetched = await client.get(AGENT_SCOPE);
    expect(fetched).toEqual(agent);

    const key = await client.generateKey(AGENT_SCOPE);
    expect(key.syncAgentKey).toBe("key-part-one:key-part-two");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/syncAgents/${AGENT_NAME}/generateKey`)).toBe(true);
  });

  test("createOrUpdate sends a JSON body and deleteAgent returns the accepted status", async () => {
    const body: SyncAgent = { properties: { syncDatabaseId: "/subscriptions/x/databases/sync" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...body, id: "agent-1" }, 201) : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdate(AGENT_SCOPE, body);
    expect(created.id).toBe("agent-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const deleted = await client.deleteAgent(AGENT_SCOPE);
    expect(deleted.status).toBe(202);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("listLinkedDatabases decodes the paged linked database payload", async () => {
    const payload = {
      value: [
        {
          id: "linked-1",
          properties: { databaseName: "DummySqlServerDb", serverName: "DummySqlServer", userName: "DummyUser" },
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SyncAgentsClient({ fetch });
    const result = await client.listLinkedDatabases(AGENT_SCOPE);
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/syncAgents/${AGENT_NAME}/linkedDatabases`)).toBe(true);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SyncAgentsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByServer(SCOPE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SyncAgentsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listByServer(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and unsafe base URLs", async () => {
    const client = new SyncAgentsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.get({ ...AGENT_SCOPE, syncAgentName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.get({ ...AGENT_SCOPE, serverName: "" })).rejects.toThrow(
      "Missing path parameter: serverName"
    );

    const malformed = new SyncAgentsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByServer(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new SyncAgentsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("sync_agents_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "syncagent" }] }));
    const tools = createMcpTools(new SyncAgentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sync_agents_list_by_server");
    if (!tool) {
      throw new Error("sync_agents_list_by_server tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"syncagent\"}]}");
  });

  test("sync_agents_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SyncAgentsClient({ fetch }));
    const invalid = await server.callTool("sync_agents_get", { ...AGENT_SCOPE, syncAgentName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sync_agents_get", AGENT_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("sync_agents_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "agent-1" }));
    const server = createMcpServer(new SyncAgentsClient({ fetch }));
    const result = await server.callTool("sync_agents_create_or_update", {
      ...AGENT_SCOPE,
      body: { properties: { syncDatabaseId: "/subscriptions/x/databases/sync" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { syncDatabaseId: "/subscriptions/x/databases/sync" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
