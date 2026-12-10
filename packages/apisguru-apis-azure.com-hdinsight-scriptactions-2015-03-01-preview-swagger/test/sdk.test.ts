import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ScriptActionsClient,
  SDK_ENDPOINTS,
  createClient,
  type ExecuteScriptActionParameters,
  type FetchLike,
  type RuntimeScriptActionDetail,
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
const RESOURCE_GROUP = "rg1";
const CLUSTER = "cluster1";
const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";
const CLUSTER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HDInsight/clusters/${CLUSTER}`;
const EXECUTION_ID = "391145124054712";

const executionDetail: RuntimeScriptActionDetail = {
  applicationName: "app1",
  name: "Test",
  parameters: "",
  roles: ["headnode", "workernode"],
  scriptExecutionId: 391145124054712,
  status: "ValidationFailed",
  uri: "http://testurl.com/install.ssh",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${CLUSTER_TEMPLATE}/executeScriptActions`,
      `GET ${CLUSTER_TEMPLATE}/scriptActions`,
      `DELETE ${CLUSTER_TEMPLATE}/scriptActions/{scriptName}`,
      `GET ${CLUSTER_TEMPLATE}/scriptExecutionHistory`,
      `GET ${CLUSTER_TEMPLATE}/scriptExecutionHistory/{scriptExecutionId}`,
      `POST ${CLUSTER_TEMPLATE}/scriptExecutionHistory/{scriptExecutionId}/promote`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ScriptActionsClient", () => {
  test("listPersistedScriptActions targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [executionDetail], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ScriptActionsClient({ fetch, token: "secret-token" });
    const result = await client.listPersistedScriptActions(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${CLUSTER_PATH}/scriptActions`);
    expect(url.searchParams.get("api-version")).toBe("2015-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("executeScriptActions posts the JSON body and resolves undefined on 202", async () => {
    const body: ExecuteScriptActionParameters = {
      persistOnSuccess: false,
      scriptActions: [
        {
          name: "app-Install",
          parameters: "",
          roles: ["edgenode"],
          uri: "https://app.com/azure/app_install.sh",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(
      client.executeScriptActions(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, body)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/executeScriptActions`);
  });

  test("deleteScriptAction and promoteScriptExecution issue DELETE and POST on the right paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.deleteScriptAction(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, "script1")).resolves.toBeUndefined();
    await expect(
      client.promoteScriptExecution(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, EXECUTION_ID)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/scriptActions/script1`);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/scriptExecutionHistory/${EXECUTION_ID}/promote`
    );
  });

  test("listScriptExecutionHistory and getScriptExecutionDetail decode the documented payloads", async () => {
    const history = { value: [executionDetail] };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(history) : json(executionDetail)));
    const client = createClient({ fetch });
    await expect(client.listScriptExecutionHistory(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).resolves.toEqual(history);
    await expect(
      client.getScriptExecutionDetail(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, EXECUTION_ID)
    ).resolves.toEqual(executionDetail);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/scriptExecutionHistory/${EXECUTION_ID}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const list = { value: [executionDetail] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(list)
    );
    const client = new ScriptActionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPersistedScriptActions(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).resolves.toEqual(list);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ScriptActionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listScriptExecutionHistory(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ScriptActionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.deleteScriptAction(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, "../secrets")
    ).rejects.toThrow("Unsafe path parameter");

    const malformed = new ScriptActionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listPersistedScriptActions(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new ScriptActionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("script_actions_list_persisted handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [executionDetail] }));
    const tools = createMcpTools(new ScriptActionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "script_actions_list_persisted");
    if (!tool) {
      throw new Error("script_actions_list_persisted tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [executionDetail] }));
  });

  test("script_actions_get_execution_detail validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ScriptActionsClient({ fetch }));
    const invalid = await server.callTool("script_actions_get_execution_detail", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      scriptExecutionId: EXECUTION_ID,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("script_actions_get_execution_detail", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      scriptExecutionId: EXECUTION_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("clusters_execute_script_actions forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ScriptActionsClient({ fetch }));
    const result = await server.callTool("clusters_execute_script_actions", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      persistOnSuccess: true,
      scriptActions: [
        { name: "app-Install", parameters: "", roles: ["edgenode"], uri: "https://app.com/app_install.sh" },
      ],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      persistOnSuccess: true,
      scriptActions: [
        { name: "app-Install", parameters: "", roles: ["edgenode"], uri: "https://app.com/app_install.sh" },
      ],
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
