import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DscNodeConfigurationClient,
  SDK_ENDPOINTS,
  createClient,
  type DscNodeConfiguration,
  type DscNodeConfigurationCreateOrUpdateParameters,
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
const ACCOUNT = "myAutomationAccount33";
const CONFIG_NAME = "SetupServer.localhost";
const ACCOUNT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/nodeConfigurations`;
const CONFIG_PATH = `${ACCOUNT_PATH}/${CONFIG_NAME}`;
const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations";
const CONFIG_TEMPLATE = `${ACCOUNT_TEMPLATE}/{nodeConfigurationName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${ACCOUNT_TEMPLATE}`,
      `DELETE ${CONFIG_TEMPLATE}`,
      `GET ${CONFIG_TEMPLATE}`,
      `PUT ${CONFIG_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DscNodeConfigurationClient", () => {
  test("listByAutomationAccount targets management.azure.com with api-version and $filter", async () => {
    const payload = {
      value: [{ name: CONFIG_NAME, configuration: { name: "SetupServer" } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DscNodeConfigurationClient({ fetch, token: "secret-token" });
    const result = await client.listByAutomationAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, {
      filter: "properties/state eq 'Available'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ACCOUNT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$filter")).toBe("properties/state eq 'Available'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get returns a single node configuration with encoded path segments", async () => {
    const payload: DscNodeConfiguration = {
      id: CONFIG_PATH,
      name: CONFIG_NAME,
      configuration: { name: "SetupServer" },
      creationTime: "2017-03-28T23:17:06.8901968+00:00",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONFIG_NAME);
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONFIG_PATH);
  });

  test("createOrUpdate sends a JSON body and returns the created configuration", async () => {
    const body: DscNodeConfigurationCreateOrUpdateParameters = {
      name: CONFIG_NAME,
      configuration: { name: "SetupServer" },
      source: { type: "embeddedContent", value: "Configuration SetupServer {}" },
      incrementNodeConfigurationBuild: true,
    };
    const created: DscNodeConfiguration = { name: CONFIG_NAME };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONFIG_NAME, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONFIG_PATH);
  });

  test("delete resolves to undefined on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONFIG_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: CONFIG_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new DscNodeConfigurationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByAutomationAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "InternalError" }, 503));
    const failing = new DscNodeConfigurationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, CONFIG_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "InternalError" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DscNodeConfigurationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new DscNodeConfigurationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByAutomationAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new DscNodeConfigurationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new DscNodeConfigurationClient({ baseUrl: "https://management.azure.com" }).buildUrl("/providers").origin
    ).toBe("https://management.azure.com");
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
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: CONFIG_NAME }] }));
    const tools = createMcpTools(new DscNodeConfigurationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dsc_node_configuration_list_by_automation_account");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"SetupServer.localhost\"}]}");
    expect(calls[0]?.method).toBe("GET");
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DscNodeConfigurationClient({ fetch }));
    const invalid = await server.callTool("dsc_node_configuration_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "",
      automationAccountName: ACCOUNT,
      nodeConfigurationName: CONFIG_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dsc_node_configuration_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeConfigurationName: CONFIG_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CONFIG_NAME }, 201));
    const server = createMcpServer(new DscNodeConfigurationClient({ fetch }));
    const result = await server.callTool("dsc_node_configuration_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeConfigurationName: CONFIG_NAME,
      body: {
        name: CONFIG_NAME,
        configuration: { name: "SetupServer" },
        source: { type: "uri", value: "https://example.test/config.ps1" },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: CONFIG_NAME,
      configuration: { name: "SetupServer" },
      source: { type: "uri", value: "https://example.test/config.ps1" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("delete tool returns a null text payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new DscNodeConfigurationClient({ fetch }));
    const result = await server.callTool("dsc_node_configuration_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeConfigurationName: CONFIG_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
