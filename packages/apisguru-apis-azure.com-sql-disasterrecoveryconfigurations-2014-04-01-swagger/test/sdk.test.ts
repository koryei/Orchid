import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DisasterRecoveryConfigurationsClient,
  SDK_ENDPOINTS,
  createClient,
  type DisasterRecoveryConfiguration,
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "sqlcrudtest-4799";
const SERVER = "sqlcrudtest-5961";
const PARTNER_SERVER =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/sqlcrudtest-4799/providers/Microsoft.Sql/servers/sqlcrudtest-5962";
const CONFIGURATION_NAME = "Default";
const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER,
};
const REF = { ...SCOPE, disasterRecoveryConfigurationName: CONFIGURATION_NAME };

const PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration";
const ITEM_TEMPLATE = `${PATH_TEMPLATE}/{disasterRecoveryConfigurationName}`;
const CONFIGURATION_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/disasterRecoveryConfiguration`;
const CONFIGURATION_ITEM_PATH = `${CONFIGURATION_PATH}/${CONFIGURATION_NAME}`;

const CONFIGURATION: DisasterRecoveryConfiguration = {
  id: CONFIGURATION_ITEM_PATH,
  name: CONFIGURATION_NAME,
  type: "Microsoft.Sql/servers/disasterRecoveryConfigurations",
  location: "West US",
  properties: {
    autoFailover: "On",
    failoverPolicy: "Automatic",
    logicalServerName: SERVER,
    partnerLogicalServerName: "sqlcrudtest-5962",
    partnerServerId: PARTNER_SERVER,
    role: "Primary",
    status: "Ready",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${PATH_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
      `POST ${ITEM_TEMPLATE}/failover`,
      `POST ${ITEM_TEMPLATE}/forceFailoverAllowDataLoss`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DisasterRecoveryConfigurationsClient", () => {
  test("list targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [CONFIGURATION] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DisasterRecoveryConfigurationsClient({ fetch, token: "secret-token" });
    const result = await client.list(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONFIGURATION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdate sends a JSON body and returns the configuration", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(REF, CONFIGURATION);
    expect(result).toEqual(CONFIGURATION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONFIGURATION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONFIGURATION_ITEM_PATH);
  });

  test("get decodes a single configuration and delete resolves to undefined", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CONFIGURATION) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.get(REF)).resolves.toEqual(CONFIGURATION);
    await expect(client.delete(REF)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CONFIGURATION_ITEM_PATH);
  });

  test("failover and failoverAllowDataLoss hit their dedicated POST paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(client.failover(REF)).resolves.toBeUndefined();
    await expect(client.failoverAllowDataLoss(REF)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONFIGURATION_ITEM_PATH}/failover`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CONFIGURATION_ITEM_PATH}/forceFailoverAllowDataLoss`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new DisasterRecoveryConfigurationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SCOPE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DisasterRecoveryConfigurationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DisasterRecoveryConfigurationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get({ ...REF, disasterRecoveryConfigurationName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new DisasterRecoveryConfigurationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new DisasterRecoveryConfigurationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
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

  test("list handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: CONFIGURATION_NAME }] }));
    const tools = createMcpTools(new DisasterRecoveryConfigurationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "disaster_recovery_configurations_list");
    if (!tool) {
      throw new Error("disaster_recovery_configurations_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Default"}]}');
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DisasterRecoveryConfigurationsClient({ fetch }));
    const invalid = await server.callTool("disaster_recovery_configurations_get", {
      ...REF,
      serverName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("disaster_recovery_configurations_get", REF);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(CONFIGURATION, 201));
    const server = createMcpServer(new DisasterRecoveryConfigurationsClient({ fetch }));
    const result = await server.callTool("disaster_recovery_configurations_create_or_update", {
      ...REF,
      body: CONFIGURATION,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONFIGURATION);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
