import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, MCP_SERVER, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "187f412d-1758-44d9-b052-169e2564721d";
const RESOURCE_GROUP = "Default-NotificationRules";
const GROUP_NAME = "SampleActionGroup";

const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups";
const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups";
const GROUP_PATH = `${GROUP_TEMPLATE}/{actionGroupName}`;
const SUBSCRIBE_TEMPLATE = `${GROUP_PATH}/subscribe`;

const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups`;
const SUBSCRIBE_PATH = `${RESOURCE_GROUP_PATH}/${GROUP_NAME}/subscribe`;

const GROUP_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  actionGroupName: GROUP_NAME,
};

const ACTION_GROUP = {
  id: `${RESOURCE_GROUP_PATH}/${GROUP_NAME}`,
  location: "Global",
  name: GROUP_NAME,
  tags: {},
  type: "Microsoft.Insights/ActionGroups",
  properties: { enabled: true, groupShortName: "sample" },
};

const ACTION_GROUP_LIST = { value: [ACTION_GROUP] };
const ERROR_RESPONSE = { code: "ResourceNotFound", message: "The action group was not found." };

const EXPECTED_ENDPOINTS = [
  `GET ${SUBSCRIPTION_TEMPLATE}`,
  `GET ${GROUP_TEMPLATE}`,
  `DELETE ${GROUP_PATH}`,
  `GET ${GROUP_PATH}`,
  `PATCH ${GROUP_PATH}`,
  `PUT ${GROUP_PATH}`,
  `POST ${SUBSCRIBE_TEMPLATE}`,
];

interface Recorded {
  url: URL;
  method: string;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("MCP tool catalogue", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.tools).toHaveLength(EXPECTED_ENDPOINTS.length);
  });

  test("list_action_groups_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ACTION_GROUP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_action_groups_by_subscription");
    if (!tool) {
      throw new Error("list_action_groups_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value.length).toBe(1);
  });

  test("get_action_group validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_action_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_action_group", GROUP_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update_action_group and delete_action_group round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACTION_GROUP)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("create_or_update_action_group", {
      ...GROUP_PARAMS,
      body: ACTION_GROUP,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(GROUP_NAME);
    const deleted = await server.callTool("delete_action_group", GROUP_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("update_action_group, enable_receiver and list_action_groups_by_resource_group hit their routes", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "PATCH") return json({ ...ACTION_GROUP, properties: { enabled: false } });
      if (init?.method === "POST") return new Response(null, { status: 200 });
      return json(ACTION_GROUP_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("update_action_group", {
      ...GROUP_PARAMS,
      body: { properties: { enabled: false } },
    });
    expect(patched.isError).toBeUndefined();
    expect(JSON.parse(patched.content[0]?.text ?? "{}").properties.enabled).toBe(false);
    const enabled = await server.callTool("enable_receiver", {
      ...GROUP_PARAMS,
      body: { receiverName: "John Doe's email" },
    });
    expect(enabled.isError).toBeUndefined();
    const listed = await server.callTool("list_action_groups_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(listed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST", "GET"]);
    expect(calls[1]?.url.pathname).toBe(SUBSCRIBE_PATH);
    expect(calls[2]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
