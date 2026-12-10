import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RuntimeScriptActionDetail,
  type ScriptActionsList,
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

const CLUSTER = {
  subscriptionId: "sub",
  resourceGroupName: "rg1",
  clusterName: "cluster1",
};

const PERSISTED: ScriptActionsList = {
  value: [
    {
      applicationName: "app",
      name: "app-Install",
      parameters: "",
      roles: ["edgenode"],
      uri: "https://app.com/azure/app_install.sh",
      status: "Succeeded",
    },
  ],
};

const DETAIL: RuntimeScriptActionDetail = {
  applicationName: "app1",
  name: "Test",
  parameters: "",
  roles: ["headnode", "workernode"],
  uri: "http://testurl.com/install.ssh",
  scriptExecutionId: 391145124054712,
  status: "ValidationFailed",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const prefix =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
      "/providers/Microsoft.HDInsight/clusters/{clusterName}";
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `POST ${prefix}/executeScriptActions`,
      `GET ${prefix}/scriptActions`,
      `DELETE ${prefix}/scriptActions/{scriptName}`,
      `GET ${prefix}/scriptExecutionHistory`,
      `GET ${prefix}/scriptExecutionHistory/{scriptExecutionId}`,
      `POST ${prefix}/scriptExecutionHistory/{scriptExecutionId}/promote`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("scriptActionsListByCluster hits the scriptActions path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PERSISTED));
    const client = new OrchidClient({ fetch });
    const result = await client.scriptActionsListByCluster(CLUSTER);
    expect(result).toEqual(PERSISTED);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.HDInsight/clusters/cluster1/scriptActions"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("executeScriptActions posts the required body and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.executeScriptActions({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      clusterName: "cluster 1",
      persistOnSuccess: true,
      scriptActions: [
        { name: "install", uri: "https://example.test/a.sh", parameters: "", roles: ["headnode"] },
      ],
    });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.HDInsight/clusters/cluster%201/executeScriptActions"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      persistOnSuccess: true,
      scriptActions: [
        { name: "install", uri: "https://example.test/a.sh", parameters: "", roles: ["headnode"] },
      ],
    });
  });

  test("scriptActionsDelete issues DELETE with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.scriptActionsDelete({ ...CLUSTER, scriptName: "my script" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.HDInsight/clusters/cluster1/scriptActions/my%20script"
    );
  });

  test("scriptExecutionHistoryListByCluster returns the history list", async () => {
    const history = { value: [DETAIL] };
    const { fetch, calls } = mockFetch(() => json(history));
    const client = new OrchidClient({ fetch });
    const result = await client.scriptExecutionHistoryListByCluster(CLUSTER);
    expect(result).toEqual(history);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/scriptExecutionHistory")).toBe(true);
  });

  test("scriptActionsGetExecutionDetail interpolates the execution id", async () => {
    const { fetch, calls } = mockFetch(() => json(DETAIL));
    const client = new OrchidClient({ fetch });
    const result = await client.scriptActionsGetExecutionDetail({
      ...CLUSTER,
      scriptExecutionId: "391145124054712",
    });
    expect(result).toEqual(DETAIL);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.HDInsight/clusters/cluster1/scriptExecutionHistory/391145124054712"
    );
  });

  test("scriptExecutionHistoryPromote issues POST on the promote path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.scriptExecutionHistoryPromote({
      ...CLUSTER,
      scriptExecutionId: "391145124054712",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/scriptExecutionHistory/391145124054712/promote")).toBe(
      true
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PERSISTED)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.scriptActionsListByCluster(CLUSTER)).resolves.toEqual(PERSISTED);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.scriptActionsListByCluster(CLUSTER).catch((err: unknown) => err);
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
    await expect(client.scriptActionsListByCluster(CLUSTER)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.scriptActionsListByCluster(CLUSTER)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() => client.scriptActionsListByCluster({ ...CLUSTER, clusterName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.scriptActionsListByCluster(CLUSTER, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/scriptExecutionHistory/{scriptExecutionId}/promote");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("script_actions_list_by_cluster handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PERSISTED));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "script_actions_list_by_cluster");
    if (!tool) {
      throw new Error("script_actions_list_by_cluster tool missing");
    }
    const result = await tool.handler(CLUSTER);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PERSISTED));
  });

  test("script_actions_get_execution_detail validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("script_actions_get_execution_detail", {
      subscriptionId: "s",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("script_actions_get_execution_detail", {
      ...CLUSTER,
      scriptExecutionId: "391145124054712",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("clusters_execute_script_actions serializes the empty result and rejects bad roles", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("clusters_execute_script_actions", {
      ...CLUSTER,
      persistOnSuccess: true,
      scriptActions: [{ name: "install", uri: "https://example.test/a.sh", roles: [] }],
    });
    expect(bad.isError).toBe(true);
    const ok = await server.callTool("clusters_execute_script_actions", {
      ...CLUSTER,
      persistOnSuccess: false,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("script_actions_delete and promote handlers run and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("script_actions_delete", { ...CLUSTER, scriptName: "s1" });
    expect(deleted.isError).toBeUndefined();
    const promoted = await server.callTool("script_execution_history_promote", {
      ...CLUSTER,
      scriptExecutionId: "1",
    });
    expect(promoted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
