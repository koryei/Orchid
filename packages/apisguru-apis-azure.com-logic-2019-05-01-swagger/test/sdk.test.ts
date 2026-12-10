import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const WORKFLOW_PAYLOAD = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Logic/workflows/wf",
  location: "brazilsouth",
  name: "wf",
  properties: { state: "Enabled" },
  type: "Microsoft.Logic/workflows",
};

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) pair of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(106);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(106);
    expect(keys.has("GET /providers/Microsoft.Logic/operations")).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}/runs/{runName}/cancel"
      )
    ).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList equivalent call hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Logic/workflows/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.call("Operations_List", { pathParams: {} });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Logic/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expands and encodes path parameters, forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.workflowsListByResourceGroup(
      { subscriptionId: "sub id", resourceGroupName: "rg/one" },
      { top: 5, filter: "State eq 'Enabled'" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Logic/workflows"
    );
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("State eq 'Enabled'");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });

  test("sends JSON bodies and bearer authorization", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKFLOW_PAYLOAD, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const body = { location: "brazilsouth", properties: { state: "Enabled" } };
    const result = await client.call("Workflows_CreateOrUpdate", {
      pathParams: { subscriptionId: "s", resourceGroupName: "rg", workflowName: "wf" },
      body,
    });
    expect(result).toEqual(WORKFLOW_PAYLOAD);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("issues POST for action-style operations", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.workflowRunsCancel({
      subscriptionId: "s",
      resourceGroupName: "rg",
      workflowName: "wf",
      runName: "run-1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Logic/workflows/wf/runs/run-1/cancel"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WORKFLOW_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("Workflows_Get", {
        pathParams: { subscriptionId: "s", resourceGroupName: "rg", workflowName: "wf" },
      })
    ).resolves.toEqual(WORKFLOW_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("Operations_List", { pathParams: {} })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("Operations_List", { pathParams: {} })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("Operations_List", { pathParams: {} })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unknown operations and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Logic/operations")).toThrow("Unsupported protocol");
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() =>
      client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "" })
    ).toThrow("Missing required path parameter: subscriptionId");
    const httpsClient = new OrchidClient();
    expect(httpsClient.buildUrl("/providers/Microsoft.Logic/operations").origin).toBe(
      "https://management.azure.com"
    );
    expect(() => httpsClient.call("Does_Not_Exist", { pathParams: {} })).toThrow("Unknown operationId");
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
      client.call("Operations_List", { pathParams: {} }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(106);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(106);
    expect(keys).toContain("GET /providers/Microsoft.Logic/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Logic/integrationServiceEnvironments/{integrationServiceEnvironmentName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list tool executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Logic/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Logic/operations");
  });

  test("workflows_get tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workflows_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("workflows_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      workflowName: "wf",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("workflows_list_by_resource_group serializes data and unknown tools error", async () => {
    const payload = { value: [WORKFLOW_PAYLOAD] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("workflows_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      query: { $top: 1 },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(106);
  });

  test("workflow_triggers_run tool issues POST and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workflow_triggers_run");
    if (!tool) {
      throw new Error("workflow_triggers_run tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workflowName: "wf",
      triggerName: "manual",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("workflow_runs_cancel tool accepts query params and rejects wrong types", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("workflow_runs_cancel", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workflowName: "wf",
      runName: "run-1",
      query: { "api-version": "2019-05-01" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const invalid = await server.callTool("workflow_runs_cancel", {
      subscriptionId: 42,
      resourceGroupName: "rg",
      workflowName: "wf",
      runName: "run-1",
    });
    expect(invalid.isError).toBe(true);
  });
});
