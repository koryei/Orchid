import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MariaDBClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FirewallRule,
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
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";
const SERVER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforMariaDB/servers/${SERVER}`;
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      `GET ${SERVER_TEMPLATE}/configurations/{configurationName}`
    );
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability"
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("MariaDBClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.DBforMariaDB/servers/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MariaDBClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DBforMariaDB/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createServer sends the JSON body and encodes path segments", async () => {
    const created = { name: SERVER, type: "Microsoft.DBforMariaDB/servers" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER, {
      location: "westus",
      properties: { createMode: "Default" },
      sku: { name: "B_Gen5_2", tier: "Basic" },
    });
    expect(result).toEqual(created);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(new URL(call?.url ?? "").pathname).toBe(SERVER_PATH);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { createMode: "Default" },
      sku: { name: "B_Gen5_2", tier: "Basic" },
    });
  });

  test("checkNameAvailability posts a body and returns the availability answer", async () => {
    const answer = { nameAvailable: true, reason: "", message: "" };
    const { fetch, calls } = mockFetch(() => json(answer));
    const client = new MariaDBClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, {
      name: "newserver",
      type: "Microsoft.DBforMariaDB/servers",
    });
    expect(result).toEqual(answer);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DBforMariaDB/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "newserver",
      type: "Microsoft.DBforMariaDB/servers",
    });
  });

  test("firewall rule create/delete and server restart resolve correctly", async () => {
    const rule: FirewallRule = {
      name: "rule1",
      properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(rule) : new Response(null, { status: 204 })
    );
    const client = new MariaDBClient({ fetch });
    const created = await client.createOrUpdateFirewallRule(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVER,
      "rule1",
      rule
    );
    expect(created).toEqual(rule);
    expect(calls[0]?.method).toBe("PUT");

    await expect(
      client.deleteFirewallRule(SUBSCRIPTION, RESOURCE_GROUP, SERVER, "rule1")
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");

    await expect(client.restartServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toBeUndefined();
    expect(calls[2]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${SERVER_PATH}/restart`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const replicas = { value: [{ name: SERVER }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(replicas)
    );
    const client = new MariaDBClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listReplicas(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toEqual(replicas);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MariaDBClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listServers(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new MariaDBClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getServer(SUBSCRIPTION, "..", SERVER)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MariaDBClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new MariaDBClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new MariaDBClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("servers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new MariaDBClient({ fetch }));
    const invalid = await server.callTool("servers_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("servers_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("databases_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "db1" }));
    const server = createMcpServer(new MariaDBClient({ fetch }));
    const result = await server.callTool("databases_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: "db1",
      body: { properties: { charset: "utf8", collation: "utf8_general_ci" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PATH}/databases/db1`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { charset: "utf8", collation: "utf8_general_ci" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(29);
  });
});
