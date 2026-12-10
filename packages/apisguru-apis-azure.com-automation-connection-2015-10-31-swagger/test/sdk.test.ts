import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AutomationConnectionClient,
  SDK_ENDPOINTS,
  createClient,
  type Connection,
  type ConnectionCreateOrUpdateParameters,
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
const RESOURCE_GROUP = "rg";
const ACCOUNT = "myAutomationAccount28";
const CONNECTION = "myConnection";
const PREFIX = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}`;
const SCOPE = `${PREFIX}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}`;
const CONNECTIONS_PATH = `${SCOPE}/connections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/${CONNECTION}`;
const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections";
const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{connectionName}`;

const sampleConnection: Connection = {
  id: CONNECTION_PATH,
  name: CONNECTION,
  type: "Microsoft.Automation/automationAccounts/connections",
  properties: {
    connectionType: { name: "Azure" },
    creationTime: "2017-03-27T07:52:29.29+00:00",
    description: "my description goes here",
    fieldDefinitionValues: { AutomationCertificateName: "myCertificateName" },
    lastModifiedTime: "2017-03-27T07:52:33.617+00:00",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AutomationConnectionClient", () => {
  test("listConnections targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleConnection], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AutomationConnectionClient({ fetch, token: "secret-token" });
    const result = await client.listConnections(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONNECTIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getConnection encodes the connection name into the item path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleConnection));
    const client = createClient({ fetch });
    const result = await client.getConnection(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONNECTION);
    expect(result).toEqual(sampleConnection);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONNECTION_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateConnection sends a JSON body on PUT and updateConnection uses PATCH", async () => {
    const body: ConnectionCreateOrUpdateParameters = {
      name: CONNECTION,
      properties: {
        connectionType: { name: "Azure" },
        description: "my description goes here",
        fieldDefinitionValues: { SubscriptionID: "subid" },
      },
    };
    const { fetch, calls } = mockFetch(() => json(sampleConnection));
    const client = new AutomationConnectionClient({ fetch });
    const created = await client.createOrUpdateConnection(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      ACCOUNT,
      CONNECTION,
      body
    );
    expect(created).toEqual(sampleConnection);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    await client.updateConnection(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONNECTION, {
      properties: { description: "updated" },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { description: "updated" } });
  });

  test("deleteConnection resolves for 204 and returns the body for 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json(sampleConnection)
    );
    const client = createClient({ fetch });
    await expect(
      client.deleteConnection(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONNECTION)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    await expect(
      client.deleteConnection(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONNECTION)
    ).resolves.toEqual(sampleConnection);
  });

  test("listAllConnections follows nextLink pagination", async () => {
    const nextLink = `https://management.azure.com${CONNECTIONS_PATH}?api-version=2015-10-31&$skip=100`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "a" }], nextLink }) : json({ value: [{ name: "b" }] })
    );
    const client = new AutomationConnectionClient({ fetch });
    const all = await client.listAllConnections(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    expect(all.map((entry) => entry.name)).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skip")).toBe("100");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2015-10-31");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "Busy" }, 429, { "Retry-After": "0" }) : json(sampleConnection)
    );
    const client = new AutomationConnectionClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(
      client.getConnection(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONNECTION)
    ).resolves.toEqual(sampleConnection);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable" }, 503));
    const failing = new AutomationConnectionClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing
      .getConnection(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONNECTION)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AutomationConnectionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getConnection(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, "../secrets")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new AutomationConnectionClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listConnections(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() =>
      new AutomationConnectionClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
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

  test("connection_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleConnection] }));
    const tools = createMcpTools(new AutomationConnectionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "connection_list_by_automation_account");
    if (!tool) {
      throw new Error("connection_list_by_automation_account tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [sampleConnection] }));
  });

  test("connection_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden" }, 403));
    const server = createMcpServer(new AutomationConnectionClient({ fetch }));
    const invalid = await server.callTool("connection_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
      automationAccountName: ACCOUNT,
      connectionName: CONNECTION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("connection_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      connectionName: CONNECTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("connection_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleConnection));
    const server = createMcpServer(new AutomationConnectionClient({ fetch }));
    const body = { name: CONNECTION, properties: { connectionType: { name: "Azure" } } };
    const result = await server.callTool("connection_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      connectionName: CONNECTION,
      body,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
