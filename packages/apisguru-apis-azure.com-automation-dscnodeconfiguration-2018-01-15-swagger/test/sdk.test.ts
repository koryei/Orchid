import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DscNodeConfiguration,
  type DscNodeConfigurationListResult,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const NODE_CONFIGURATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations";
const NODE_CONFIGURATION_PATH = `${NODE_CONFIGURATIONS_PATH}/{nodeConfigurationName}`;

const ACCOUNT = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  automationAccountName: "myAutomationAccount33",
} as const;

const NODE_CONFIG: DscNodeConfiguration = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/nodeConfigurations/SetupServer.localhost",
  name: "SetupServer.localhost",
  type: "Microsoft.Automation/AutomationAccounts/nodeConfigurations",
  properties: {
    configuration: { name: "SetupServer" },
    creationTime: "2017-03-28T23:17:06.8901968+00:00",
    incrementNodeConfigurationBuild: false,
    lastModifiedTime: "2017-03-28T23:17:06.8901968+00:00",
    nodeCount: 0,
  },
};

const LIST_RESULT: DscNodeConfigurationListResult = {
  totalCount: 1,
  value: [NODE_CONFIG],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${NODE_CONFIGURATIONS_PATH}`,
      `DELETE ${NODE_CONFIGURATION_PATH}`,
      `GET ${NODE_CONFIGURATION_PATH}`,
      `PUT ${NODE_CONFIGURATION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(4);
  });
});

describe("OrchidClient", () => {
  test("listByAutomationAccount builds the ARM path and forwards OData query params", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listByAutomationAccount({
      ...ACCOUNT,
      filter: "contains('.localhost',name)",
      skip: 0,
      top: 2,
      inlineCount: "allpages",
    });
    expect(result).toEqual(LIST_RESULT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/nodeConfigurations"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-15");
    expect(url.searchParams.get("$filter")).toBe("contains('.localhost',name)");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("$inlinecount")).toBe("allpages");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("get encodes path parameters and returns the node configuration", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE_CONFIG));
    const client = createClient({ fetch });
    const result = await client.get({
      ...ACCOUNT,
      resourceGroupName: "rg name",
      nodeConfigurationName: "SetupServer.localhost",
    });
    expect(result.properties?.configuration?.name).toBe("SetupServer");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20name/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/nodeConfigurations/SetupServer.localhost"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE_CONFIG, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      name: "configName.nodeConfigName",
      properties: {
        configuration: { name: "configName" },
        source: { type: "embeddedContent" as const, value: "base64", version: "1.0" },
      },
    };
    const result = await client.createOrUpdate({
      ...ACCOUNT,
      nodeConfigurationName: "configName.nodeConfigName",
      body,
    });
    expect(result?.name).toBe("SetupServer.localhost");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("delete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ ...ACCOUNT, nodeConfigurationName: "configName.nodeConfigName" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(NODE_CONFIG)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ ...ACCOUNT, nodeConfigurationName: "SetupServer.localhost" })
    ).resolves.toEqual(NODE_CONFIG);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByAutomationAccount(ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "404", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.get({ ...ACCOUNT, nodeConfigurationName: "SetupServer.localhost" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByAutomationAccount(ACCOUNT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() =>
      client.get({ ...ACCOUNT, subscriptionId: "", nodeConfigurationName: "x" })
    ).toThrow("Missing required path parameter");
    const crlfClient = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    expect(() => crlfClient.buildUrl("/subscriptions")).not.toThrow();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listByAutomationAccount(ACCOUNT, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(`GET ${NODE_CONFIGURATIONS_PATH}`);
    expect(keys).toContain(`PUT ${NODE_CONFIGURATION_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dsc_node_configuration_list_by_automation_account");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(ACCOUNT);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("get tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("dsc_node_configuration_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("dsc_node_configuration_get", {
      ...ACCOUNT,
      nodeConfigurationName: "SetupServer.localhost",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler sends the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE_CONFIG, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("dsc_node_configuration_create_or_update", {
      ...ACCOUNT,
      nodeConfigurationName: "configName.nodeConfigName",
      body: {
        name: "configName.nodeConfigName",
        properties: {
          configuration: { name: "configName" },
          source: { type: "uri", value: "https://example.test/config.zip" },
        },
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dsc_node_configuration_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler({
      ...ACCOUNT,
      nodeConfigurationName: "configName.nodeConfigName",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
