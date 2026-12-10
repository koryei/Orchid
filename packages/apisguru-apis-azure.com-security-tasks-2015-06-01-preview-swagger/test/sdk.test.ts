import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityTasksClient,
  createClient,
  type FetchLike,
  type SecurityTask,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const LOCATION = "westeurope";
const RESOURCE_GROUP = "myRg";
const TASK_NAME = "62609ee7-d0a5-8616-9fe4-1df5cca7758d";

const taskFixture: SecurityTask = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/tasks/${TASK_NAME}`,
  name: TASK_NAME,
  type: "Microsoft.Security/locations/tasks",
  properties: {
    creationTimeUtc: "2018-03-05T10:42:03.9935508Z",
    lastStateChangeTimeUtc: "2018-03-05T10:42:03.9935508Z",
    securityTaskParameters: { location: "uksouth", name: "NetworkSecurityGroupMissingOnSubnet" },
    state: "Active",
    subState: "NA",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityTasksClient", () => {
  test("listTasks targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [taskFixture], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SecurityTasksClient({ fetch, token: "secret-token" });
    const result = await client.listTasks(SUBSCRIPTION, { filter: "state eq 'Active'" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/tasks`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Active'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listTasksByHomeRegion and listTasksByResourceGroup build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [taskFixture] }));
    const client = createClient({ fetch });
    await client.listTasksByHomeRegion(SUBSCRIPTION, LOCATION);
    await client.listTasksByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, { filter: "x" });

    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/tasks`
    );
    expect(first.searchParams.get("$filter")).toBeNull();

    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/tasks`
    );
    expect(second.searchParams.get("$filter")).toBe("x");
    expect(second.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("getSubscriptionLevelTask and getResourceGroupLevelTask return the task payload", async () => {
    const { fetch, calls } = mockFetch(() => json(taskFixture));
    const client = createClient({ fetch });
    await expect(client.getSubscriptionLevelTask(SUBSCRIPTION, LOCATION, TASK_NAME)).resolves.toEqual(taskFixture);
    await expect(
      client.getResourceGroupLevelTask(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, TASK_NAME)
    ).resolves.toEqual(taskFixture);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/tasks/${TASK_NAME}`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/tasks/${TASK_NAME}`
    );
  });

  test("update task state posts with no body and resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(
      client.updateSubscriptionLevelTaskState(SUBSCRIPTION, LOCATION, TASK_NAME, "Dismiss")
    ).resolves.toBeUndefined();
    await expect(
      client.updateResourceGroupLevelTaskState(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, TASK_NAME, "Activate")
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/tasks/${TASK_NAME}/Dismiss`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/tasks/${TASK_NAME}/Activate`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SecurityTasksClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTasks(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SecurityTasksClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getSubscriptionLevelTask(SUBSCRIPTION, LOCATION, TASK_NAME).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SecurityTasksClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getSubscriptionLevelTask(SUBSCRIPTION, LOCATION, "../secrets")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new SecurityTasksClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getSubscriptionLevelTask(SUBSCRIPTION, LOCATION, TASK_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new SecurityTasksClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("tasks_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [taskFixture] }));
    const tools = createMcpTools(new SecurityTasksClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tasks_list");
    if (!tool) {
      throw new Error("tasks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [taskFixture] }));
  });

  test("tasks_get_subscription_level_task validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SecurityTasksClient({ fetch }));
    const invalid = await server.callTool("tasks_get_subscription_level_task", {
      subscriptionId: "not-a-guid",
      ascLocation: LOCATION,
      taskName: TASK_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tasks_get_subscription_level_task", {
      subscriptionId: SUBSCRIPTION,
      ascLocation: LOCATION,
      taskName: TASK_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update tool forwards the action type and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new SecurityTasksClient({ fetch }));
    const result = await server.callTool("tasks_update_resource_group_level_task_state", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      taskName: TASK_NAME,
      taskUpdateActionType: "Resolve",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/Resolve")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
