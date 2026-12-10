import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AgentRegistration,
  type DscNode,
  type DscNodeListResult,
  type DscNodeReport,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

const SUBSCRIPTION = "subid";
const RESOURCE_GROUP = "rg";
const ACCOUNT = "myAutomationAccount33";
const NODE_ID = "e1243a76-a9bd-432f-bde3-ad8f317ee786";
const REPORT_ID = "903a5ead-140c-11e7-a943-000d3a6140c9";

const ACCOUNT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}`;

const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

const EXPECTED_ENDPOINT_KEYS: readonly string[] = [
  `GET ${ACCOUNT_TEMPLATE}/agentRegistrationInformation`,
  `POST ${ACCOUNT_TEMPLATE}/agentRegistrationInformation/regenerateKey`,
  `GET ${ACCOUNT_TEMPLATE}/nodes`,
  `DELETE ${ACCOUNT_TEMPLATE}/nodes/{nodeId}`,
  `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}`,
  `PATCH ${ACCOUNT_TEMPLATE}/nodes/{nodeId}`,
  `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}/reports`,
  `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}/reports/{reportId}`,
  `GET ${ACCOUNT_TEMPLATE}/nodes/{nodeId}/reports/{reportId}/content`,
];

const AGENT_REGISTRATION: AgentRegistration = {
  endpoint: "https://eus2-agentservice-prod-1.azure-automation.net/accounts/bd8fac9e",
  keys: { primary: "primary-key", secondary: "secondary-key" },
  id: "/subscriptions/subid/resourceGroups/rg/agentRegistrationInformation",
};

const NODE: DscNode = {
  id: `${ACCOUNT_PATH}/nodes/${NODE_ID}`,
  name: "DSCCOMP",
  type: "Microsoft.Automation/AutomationAccounts/Nodes",
  properties: {
    extensionHandler: [{ name: "Microsoft.Powershell.DSC", version: "2.75.0.0" }],
    ip: "ip",
    nodeConfiguration: { name: "SetupServer.localhost" },
    nodeId: NODE_ID,
    status: "Pending",
  },
};

const NODE_LIST: DscNodeListResult = { totalCount: 1, value: [NODE] };

const REPORT: DscNodeReport = {
  configurationVersion: "2.0.0",
  hostName: "DSCCOMP",
  numberOfResources: 1,
  reportId: REPORT_ID,
  status: "Compliant",
  type: "Consistency",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(sorted(keys)).toEqual(sorted(EXPECTED_ENDPOINT_KEYS));
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("agentRegistrationInformationGet hits the registration path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(AGENT_REGISTRATION));
    const client = new OrchidClient({ fetch });
    const result = await client.agentRegistrationInformationGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
    });
    expect(result).toEqual(AGENT_REGISTRATION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${ACCOUNT_PATH}/agentRegistrationInformation`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("agentRegistrationInformationRegenerateKey posts the key name body", async () => {
    const { fetch, calls } = mockFetch(() => json(AGENT_REGISTRATION));
    const client = new OrchidClient({ fetch });
    const result = await client.agentRegistrationInformationRegenerateKey({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      body: { keyName: "secondary" },
    });
    expect(result.keys?.secondary).toBe("secondary-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyName: "secondary" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${ACCOUNT_PATH}/agentRegistrationInformation/regenerateKey`
    );
  });

  test("dscNodeListByAutomationAccount forwards OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE_LIST));
    const client = createClient({ fetch });
    const result = await client.dscNodeListByAutomationAccount({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      filter: "contains('DSCCOMP',name)",
      skip: 0,
      top: 20,
      inlinecount: "allpages",
    });
    expect(result.totalCount).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ACCOUNT_PATH}/nodes`);
    expect(url.searchParams.get("$filter")).toBe("contains('DSCCOMP',name)");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("$top")).toBe("20");
    expect(url.searchParams.get("$inlinecount")).toBe("allpages");
    expect(url.searchParams.get("api-version")).toBe("2018-01-15");
  });

  test("dscNodeGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.dscNodeGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: "node/with space",
    });
    expect(result.name).toBe("DSCCOMP");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/nodes/node%2Fwith%20space`);
  });

  test("dscNodeUpdate issues PATCH with the update body", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE));
    const client = new OrchidClient({ fetch });
    const result = await client.dscNodeUpdate({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
      body: { nodeId: NODE_ID, properties: { nodeConfiguration: { name: "SetupServer.localhost" } } },
    });
    expect(result.id).toContain(NODE_ID);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      nodeId: NODE_ID,
      properties: { nodeConfiguration: { name: "SetupServer.localhost" } },
    });
  });

  test("dscNodeDelete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.dscNodeDelete({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("nodeReportsListByNode and nodeReportsGet hit the report paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/reports")) {
        return json({ value: [REPORT] });
      }
      return json(REPORT);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.nodeReportsListByNode({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
      filter: "status eq 'Compliant'",
    });
    expect(list.value?.[0]?.reportId).toBe(REPORT_ID);
    const one = await client.nodeReportsGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
      reportId: REPORT_ID,
    });
    expect(one.hostName).toBe("DSCCOMP");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("status eq 'Compliant'");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/nodes/${NODE_ID}/reports/${REPORT_ID}`);
  });

  test("nodeReportsGetContent returns the report content document", async () => {
    const content = { NodeName: "ANAGG-2008R2", StatusData: ["{}"] };
    const { fetch, calls } = mockFetch(() => json(content));
    const client = new OrchidClient({ fetch });
    const result = await client.nodeReportsGetContent({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
      reportId: REPORT_ID,
    });
    expect(result).toEqual(content);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${ACCOUNT_PATH}/nodes/${NODE_ID}/reports/${REPORT_ID}/content`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NODE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.dscNodeGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        nodeId: NODE_ID,
      })
    ).resolves.toEqual(NODE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .agentRegistrationInformationGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
      })
      .catch((err: unknown) => err);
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
    await expect(
      client.dscNodeGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        nodeId: NODE_ID,
      })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.nodeReportsGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        nodeId: NODE_ID,
        reportId: REPORT_ID,
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, traversal segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(`${ACCOUNT_PATH}/nodes`)).toThrow("Unsupported protocol");
    expect(() =>
      client.dscNodeGet({
        subscriptionId: "",
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        nodeId: NODE_ID,
      })
    ).toThrow("Missing required path parameter");
    expect(() =>
      client.dscNodeGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        nodeId: "..",
      })
    ).toThrow("traversal blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(NODE));
    const client = new OrchidClient({ fetch, headers: { "x-test": "a\r\nb" }, maxRetries: 0 });
    await expect(
      client.dscNodeGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        nodeId: NODE_ID,
      })
    ).rejects.toThrow("Invalid CRLF sequence");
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
      client.agentRegistrationInformationGet(
        { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, automationAccountName: ACCOUNT },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(sorted(keys)).toEqual(sorted(EXPECTED_ENDPOINT_KEYS));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("agent_registration_information_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(AGENT_REGISTRATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "agent_registration_information_get");
    if (!tool) {
      throw new Error("agent_registration_information_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AGENT_REGISTRATION));
  });

  test("dsc_node_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("dsc_node_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("dsc_node_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("dsc_node_list_by_automation_account returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(NODE_LIST)).fetch }));
    const ok = await server.callTool("dsc_node_list_by_automation_account", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      top: 5,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(NODE_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("dsc_node_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dsc_node_delete");
    if (!tool) {
      throw new Error("dsc_node_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("dsc_node_update handler sends the node configuration body", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dsc_node_update");
    if (!tool) {
      throw new Error("dsc_node_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      nodeId: NODE_ID,
      nodeConfigurationName: "SetupServer.localhost",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      nodeId: NODE_ID,
      properties: { nodeConfiguration: { name: "SetupServer.localhost" } },
    });
  });
});
