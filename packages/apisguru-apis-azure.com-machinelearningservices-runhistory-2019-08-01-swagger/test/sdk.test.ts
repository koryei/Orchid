import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  RunHistoryClient,
  type FetchLike,
  type WorkspaceScope,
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

const SCOPE: WorkspaceScope = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-ml",
  workspaceName: "ws-ml",
};

const EXPERIMENT = "exp-1";
const RUN = "run-1";
const BASE = `/history/v1.0/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/${SCOPE.workspaceName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(26);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("Experiments_GetById");
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("Experiments_GetByQuery");
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("RunArtifacts_ListSasByPrefix");
  });
});

describe("RunHistoryClient", () => {
  test("getExperiment targets the workspace path with bearer auth", async () => {
    const payload = { name: EXPERIMENT, experimentId: "e1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RunHistoryClient({ fetch, token: "secret-token" });
    const result = await client.getExperiment(SCOPE, EXPERIMENT);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`${BASE}/experiments/${EXPERIMENT}`);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("queryRunMetrics forwards merge strategy query options and the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.queryRunMetrics(
      SCOPE,
      EXPERIMENT,
      { filter: "runId eq 'run-1'", top: 5 },
      { mergeStrategyType: "MergeToVector", mergeStrategySettingsVersion: "2" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/experiments/${EXPERIMENT}/metrics:query`);
    expect(url.searchParams.get("MergeStrategyType")).toBe("MergeToVector");
    expect(url.searchParams.get("MergeStrategySettings.Version")).toBe("2");
    expect(url.searchParams.get("MergeStrategyOptions")).toBeNull();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ filter: "runId eq 'run-1'", top: 5 });
  });

  test("getChildRuns repeats $orderby entries and encodes $top/$count", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new RunHistoryClient({ fetch });
    await client.getChildRuns(SCOPE, EXPERIMENT, RUN, {
      filter: "status eq 'Completed'",
      orderBy: ["name", "runNumber desc"],
      sortOrder: "Desc",
      top: 10,
      count: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/experiments/${EXPERIMENT}/runs/${RUN}/children`);
    expect(url.searchParams.getAll("$orderby")).toEqual(["name", "runNumber desc"]);
    expect(url.searchParams.get("$sortorder")).toBe("Desc");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("status eq 'Completed'");
  });

  test("patchRun sends a JSON body and deleteRunTags sends the tag array", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: RUN }));
    const client = createClient({ fetch });
    await client.patchRun(SCOPE, EXPERIMENT, RUN, { runId: RUN, status: "Running", tags: { a: "b" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ runId: RUN, status: "Running", tags: { a: "b" } });

    await client.deleteRunTags(SCOPE, EXPERIMENT, RUN, ["t1", "t2"]);
    expect(calls[1]?.method).toBe("DELETE");
    expect(JSON.parse(calls[1]?.body ?? "[]")).toEqual(["t1", "t2"]);
  });

  test("artifact helpers carry optional path and continuation token", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json("https://blob.example/sas") : json({ value: [] })
    );
    const client = new RunHistoryClient({ fetch });
    const uri = await client.getArtifactSasUri(SCOPE, EXPERIMENT, RUN, "outputs/model.pkl");
    expect(uri).toBe("https://blob.example/sas");
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`${BASE}/experiments/${EXPERIMENT}/runs/${RUN}/artifacts/artifacturi`);
    expect(first.searchParams.get("path")).toBe("outputs/model.pkl");

    await client.listArtifactSasByPrefix(SCOPE, EXPERIMENT, RUN, "outputs", "token-2");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`${BASE}/experiments/${EXPERIMENT}/runs/${RUN}/artifacts/prefix/contentinfo`);
    expect(second.searchParams.get("continuationToken")).toBe("token-2");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const page = { value: [{ name: EXPERIMENT }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(page)
    );
    const client = new RunHistoryClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.queryExperiments(SCOPE, { top: 1 })).resolves.toEqual(page);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RunHistoryClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.queryExperiments(SCOPE, {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and bad protocols", async () => {
    const client = new RunHistoryClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getRun(SCOPE, "../secrets", RUN)).rejects.toThrow("Invalid path parameter: experimentName");
    await expect(client.getRun(SCOPE, EXPERIMENT, "")).rejects.toThrow("Missing path parameter: runId");

    const malformed = new RunHistoryClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getRunDetails(SCOPE, EXPERIMENT, RUN)).rejects.toThrow("Malformed JSON response");

    expect(() => new RunHistoryClient({ baseUrl: "ftp://example.test" }).buildUrl("/history")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection when the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RunHistoryClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getExperiment(SCOPE, EXPERIMENT)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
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

  test("experiments_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: EXPERIMENT }));
    const tools = createMcpTools(new RunHistoryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "experiments_get");
    if (!tool) {
      throw new Error("experiments_get tool missing");
    }
    const result = await tool.handler({ ...SCOPE, experimentName: EXPERIMENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${EXPERIMENT}"}`);
  });

  test("runs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RunHistoryClient({ fetch }));
    const invalid = await server.callTool("runs_get", { ...SCOPE, experimentName: "", runId: RUN });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("runs_get", { ...SCOPE, experimentName: EXPERIMENT, runId: RUN });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("runs_patch forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: RUN }));
    const server = createMcpServer(new RunHistoryClient({ fetch }));
    const result = await server.callTool("runs_patch", {
      ...SCOPE,
      experimentName: EXPERIMENT,
      runId: RUN,
      body: { status: "Running" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ status: "Running" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
