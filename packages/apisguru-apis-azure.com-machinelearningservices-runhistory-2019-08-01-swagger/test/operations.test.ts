import { describe, expect, test } from "bun:test";
import { RunHistoryClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Call {
  readonly method: string;
  readonly url: URL;
  readonly body: string | undefined;
}

function recorder(): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      method: init?.method ?? "GET",
      url: new URL(input instanceof Request ? input.url : String(input)),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const PATH_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-ml",
  workspaceName: "ws-ml",
  experimentName: "exp-1",
  experimentId: "eid-1",
  runId: "run-1",
  metricId: "metric-1",
};

function pathValue(key: string): string {
  return PATH_VALUES[key] ?? "value";
}

function pathInput(template: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    out[key] = pathValue(key);
  }
  return out;
}

function expand(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => pathValue(key));
}

/** Extra (non-path) input of every operation, keyed by operation id. */
const EXTRA: Readonly<Record<string, Record<string, unknown>>> = {
  Experiments_GetById: {},
  Experiments_Update: { body: { description: "updated", tags: { a: "b" } } },
  Experiments_DeleteTags: { body: { tags: ["t1"] } },
  Experiments_Get: {},
  Experiments_Create: {},
  Events_BatchPost: { body: { events: [{ name: "event" }] } },
  Runs_BatchAddOrModify: { body: { runs: [{ runId: "run-1" }] } },
  RunMetrics_Get: {},
  RunMetrics_GetByQuery: { body: { top: 5 }, mergeStrategyType: "MergeToVector" },
  Runs_Get: {},
  Runs_Patch: { body: { status: "Running" } },
  RunArtifacts_ListInContainer: { continuationToken: "token-1" },
  RunArtifacts_GetSasUri: { path: "outputs/model.pkl" },
  RunArtifacts_BatchCreateEmptyArtifacts: { body: { paths: [{ path: "outputs" }] } },
  RunArtifacts_GetContentInformation: { path: "outputs" },
  RunArtifacts_GetById: { path: "outputs" },
  RunArtifacts_ListInPath: { path: "outputs", continuationToken: "token-1" },
  RunArtifacts_ListSasByPrefix: { path: "outputs", continuationToken: "token-1" },
  RunMetrics_BatchPost: { body: { values: [{ name: "loss" }] } },
  Runs_GetChild: {
    filter: "status eq 'Completed'",
    orderBy: ["name", "runNumber desc"],
    sortOrder: "Desc",
    top: 3,
    count: true,
  },
  Runs_GetDetails: {},
  Events_Post: { body: { name: "event" } },
  RunMetrics_Post: { body: { name: "accuracy" } },
  Runs_DeleteTags: { tags: ["t1", "t2"] },
  Runs_GetByQuery: { body: { top: 1 } },
  Experiments_GetByQuery: { body: { top: 1 } },
};

const SCOPE_AND_RUN = {
  subscriptionId: "s",
  resourceGroupName: "r",
  workspaceName: "w",
  experimentName: "e",
  runId: "run-1",
};

describe("MCP dispatch covers every OpenAPI operation", () => {
  test("all 26 tools hit the SDK method and path of their endpoint", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new RunHistoryClient({ fetch, token: "dispatch-token" }));
    expect(MCP_TOOLS).toHaveLength(26);
    for (const tool of MCP_TOOLS) {
      const before = calls.length;
      const input = { ...pathInput(tool.path), ...(EXTRA[tool.operationId] ?? {}) };
      const result = await server.callTool(tool.name, input);
      expect(result.isError).toBeUndefined();
      const call = calls[before];
      expect(call?.method).toBe(tool.method);
      expect(call?.url.pathname).toBe(expand(tool.path));
      expect(call?.url.origin).toBe("https://azure.local");
    }
    expect(calls).toHaveLength(26);
  });

  test("every operation has an input fixture, so none is silently skipped", () => {
    expect(Object.keys(EXTRA)).toHaveLength(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(Object.prototype.hasOwnProperty.call(EXTRA, tool.operationId)).toBe(true);
    }
  });

  test("query options reach the URL of the operations that declare them", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new RunHistoryClient({ fetch }));
    await server.callTool("run_metrics_get_by_query", {
      subscriptionId: "s",
      resourceGroupName: "r",
      workspaceName: "w",
      experimentName: "e",
      body: { top: 5 },
      mergeStrategyType: "MergeToVector",
      mergeStrategySettingsVersion: "2",
    });
    const query = calls[0]?.url.searchParams;
    expect(query?.get("MergeStrategyType")).toBe("MergeToVector");
    expect(query?.get("MergeStrategySettings.Version")).toBe("2");
    expect(query?.get("MergeStrategyOptions")).toBeNull();

    await server.callTool("runs_get_child", { ...SCOPE_AND_RUN, orderBy: ["name", "runNumber desc"], top: 3, count: true });
    const child = calls[1]?.url.searchParams;
    expect(child?.getAll("$orderby")).toEqual(["name", "runNumber desc"]);
    expect(child?.get("$top")).toBe("3");
    expect(child?.get("$count")).toBe("true");
  });

  test("JSON bodies are forwarded for the body operations", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new RunHistoryClient({ fetch }));
    await server.callTool("runs_patch", {
      ...SCOPE_AND_RUN,
      body: { status: "Running", tags: { a: "b" } },
    });
    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ status: "Running", tags: { a: "b" } });

    await server.callTool("runs_delete_tags", { ...SCOPE_AND_RUN, tags: ["t1", "t2"] });
    const second = calls[1];
    expect(second?.method).toBe("DELETE");
    expect(JSON.parse(second?.body ?? "[]")).toEqual(["t1", "t2"]);
  });

  test("optional parameters are omitted from the query when absent", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new RunHistoryClient({ fetch }));
    await server.callTool("run_artifacts_list_in_path", {
      subscriptionId: "s",
      resourceGroupName: "r",
      workspaceName: "w",
      experimentName: "e",
      runId: "run-1",
    });
    const call = calls[0];
    expect(call?.url.searchParams.get("path")).toBeNull();
    expect(call?.url.searchParams.get("continuationToken")).toBeNull();
  });

  test("void operations answer with a null payload", async () => {
    const { fetch } = recorder();
    const server = createMcpServer(new RunHistoryClient({ fetch }));
    const bodies: Readonly<Record<string, Record<string, unknown>>> = {
      events_post: { name: "event" },
      run_metrics_post: { name: "accuracy" },
      run_metrics_batch_post: { values: [{ name: "loss" }] },
    };
    for (const [name, body] of Object.entries(bodies)) {
      const result = await server.callTool(name, { ...SCOPE_AND_RUN, body });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    }
  });
});

describe("MCP input validation", () => {
  const server = createMcpServer(new RunHistoryClient({ fetch: recorder().fetch }));

  test("rejects unknown keys, missing path parameters and empty values", async () => {
    expect((await server.callTool("runs_get", { ...SCOPE_AND_RUN, unexpected: 1 })).isError).toBe(true);
    expect((await server.callTool("runs_get", { ...SCOPE_AND_RUN, runId: "" })).isError).toBe(true);
    expect(
      (await server.callTool("runs_get", { subscriptionId: "s", resourceGroupName: "r", workspaceName: "w", experimentName: "e" }))
        .isError
    ).toBe(true);
  });

  test("rejects wrongly typed bodies and a non-array tag list", async () => {
    expect((await server.callTool("run_metrics_post", { ...SCOPE_AND_RUN, body: { numCells: "many" } })).isError).toBe(true);
    expect((await server.callTool("run_metrics_post", { ...SCOPE_AND_RUN, body: { cells: [1] } })).isError).toBe(true);
    expect((await server.callTool("runs_delete_tags", { ...SCOPE_AND_RUN, tags: "t1" })).isError).toBe(true);
    expect((await server.callTool("runs_patch", { ...SCOPE_AND_RUN, body: { status: 5 } })).isError).toBe(true);
  });

  test("accepts an empty body object and the boundary values of the enums", async () => {
    const { fetch } = recorder();
    const client = createMcpServer(new RunHistoryClient({ fetch }));
    expect((await client.callTool("runs_patch", { ...SCOPE_AND_RUN, body: {} })).isError).toBeUndefined();
    expect(
      (await client.callTool("runs_get_child", { ...SCOPE_AND_RUN, sortOrder: "Asc", top: 0, count: false })).isError
    ).toBeUndefined();
    expect((await client.callTool("runs_get_child", { ...SCOPE_AND_RUN, sortOrder: "Sideways" })).isError).toBe(true);
  });

  test("unknown tool names fail without throwing", async () => {
    const result = await server.callTool("runs_nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: runs_nope");
  });
});
