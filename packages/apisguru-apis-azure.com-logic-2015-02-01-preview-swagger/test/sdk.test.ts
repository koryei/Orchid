import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Workflow,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCESS_KEY_NAME,
  ACTION_NAME,
  HISTORY_NAME,
  RESOURCE_GROUP,
  RUN_NAME,
  SUB_ID,
  TRIGGER_NAME,
  VERSION_ID,
  WF_TEMPLATE,
  WORKFLOW,
  WORKFLOW_LIST,
  WORKFLOW_NAME,
  WORKFLOW_RUN,
  WORKFLOW_TRIGGER,
  WF_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const WF_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  workflowName: WORKFLOW_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers all 27 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${WF_TEMPLATE}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows");
    expect(keys).toContain(`GET ${WF_TEMPLATE}/triggers/`);
    expect(keys).toContain(`GET ${WF_TEMPLATE}/versions/{versionId}`);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(27);
  });
});

describe("OrchidClient", () => {
  test("workflowsGet hits the workflow path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKFLOW));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.workflowsGet(WF_PARAMS);
    expect(result.name).toBe(WORKFLOW_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(WF_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-02-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("workflowsCreateOrUpdate sends a JSON body and resolves tokens lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKFLOW));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const payload: Workflow = { location: "westus", properties: { state: "Enabled" } };
    await client.workflowsCreateOrUpdate(WF_PARAMS, payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(refreshes).toBe(1);
  });

  test("workflowsListByResourceGroup forwards $top and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKFLOW_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.workflowsListByResourceGroup(
      { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP },
      { top: 5, filter: "state eq 'Enabled'" }
    );
    expect(result.value?.[0]?.name).toBe(WORKFLOW_NAME);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("state eq 'Enabled'");
  });

  test("workflowsDelete returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.workflowsDelete(WF_PARAMS)).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(WORKFLOW)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.workflowsGet(WF_PARAMS)).resolves.toEqual(WORKFLOW);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.workflowRunsGet({ ...WF_PARAMS, runName: RUN_NAME }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.workflowAccessKeysGet({ ...WF_PARAMS, accessKeyName: ACCESS_KEY_NAME })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.workflowTriggersGet({ ...WF_PARAMS, triggerName: TRIGGER_NAME })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKFLOW_RUN));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.workflowRunsGet({ ...WF_PARAMS, resourceGroupName: "rg name", runName: RUN_NAME });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.Logic/workflows/${WORKFLOW_NAME}/runs/${RUN_NAME}`
    );
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.workflowsGet(WF_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(27);
  });

  test("workflows_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WORKFLOW));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workflows_get");
    if (!tool) {
      throw new Error("workflows_get tool missing");
    }
    const result = await tool.handler(WF_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WORKFLOW));
  });

  test("workflow_runs_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workflow_runs_get", { ...WF_PARAMS, runName: "bad/name" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workflow_runs_get", { ...WF_PARAMS, runName: RUN_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("workflow_triggers_get and workflow_run_actions_get reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/actions") ? json({ value: [] }) : json(WORKFLOW_TRIGGER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const trigger = await server.callTool("workflow_triggers_get", { ...WF_PARAMS, triggerName: TRIGGER_NAME });
    expect(trigger.isError).toBeUndefined();
    const actions = await server.callTool("workflow_run_actions_list", { ...WF_PARAMS, runName: RUN_NAME });
    expect(actions.isError).toBeUndefined();
    expect(calls[1]?.url.pathname).toBe(`${WF_PATH}/runs/${RUN_NAME}/actions`);
  });

  test("workflow_trigger_histories_get and workflow_versions_get interpolate path params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("workflow_trigger_histories_get", {
      ...WF_PARAMS,
      triggerName: TRIGGER_NAME,
      historyName: HISTORY_NAME,
    });
    await server.callTool("workflow_versions_get", { ...WF_PARAMS, versionId: VERSION_ID });
    expect(calls[0]?.url.pathname).toBe(`${WF_PATH}/triggers/${TRIGGER_NAME}/histories/${HISTORY_NAME}`);
    expect(calls[1]?.url.pathname).toBe(`${WF_PATH}/versions/${VERSION_ID}`);
  });

  test("workflow_run_actions_get interpolates the action name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACTION_NAME }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workflow_run_actions_get", {
      ...WF_PARAMS,
      runName: RUN_NAME,
      actionName: ACTION_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${WF_PATH}/runs/${RUN_NAME}/actions/${ACTION_NAME}`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
