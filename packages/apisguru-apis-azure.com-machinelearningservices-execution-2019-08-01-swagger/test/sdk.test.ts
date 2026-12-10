import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExecutionClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "demo_resource_group",
  workspaceName: "demo_workspace",
  experimentName: "demo_experiment",
};

const EXPERIMENT_TEMPLATE =
  "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}";

const EXPERIMENT_PATH =
  "/execution/v1.0/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/demo_resource_group/providers/Microsoft.MachineLearningServices/workspaces/demo_workspace/experiments/demo_experiment";

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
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

const runDefinition = {
  configuration: {
    framework: "Python" as const,
    script: "findsquare.py",
    target: "amlcompute",
    nodeCount: 1,
    arguments: ["234"],
  },
  runType: "experiment",
  snapshotId: "11111111-2222-3333-4444-555555555555",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${EXPERIMENT_TEMPLATE}/runId/{runId}/cancel`,
      `POST ${EXPERIMENT_TEMPLATE}/snapshotrun`,
      `POST ${EXPERIMENT_TEMPLATE}/startlocalrun`,
      `POST ${EXPERIMENT_TEMPLATE}/startrun`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Execution_CancelRunWithUri",
      "Execution_StartSnapshotRun",
      "Execution_StartLocalRun",
      "Execution_StartRun",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ExecutionClient", () => {
  test("cancelRunWithUri posts to the run cancel route with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "demorun_15501234342_0" }));
    const client = new ExecutionClient({ fetch, accessToken: "token-abc" });
    const result = await client.cancelRunWithUri({ ...SCOPE, runId: "demorun_15501234342_0" });
    expect(result.runId).toBe("demorun_15501234342_0");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${EXPERIMENT_PATH}/runId/demorun_15501234342_0/cancel`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("startSnapshotRun serializes the run definition and forwards the runId query", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "created_1" }));
    const client = createClient({ fetch });
    const result = await client.startSnapshotRun(SCOPE, runDefinition, { runId: "created_1" });
    expect(result.runId).toBe("created_1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${EXPERIMENT_PATH}/snapshotrun`);
    expect(url.searchParams.get("runId")).toBe("created_1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(runDefinition);
  });

  test("startLocalRun decodes JSON and binary responses", async () => {
    const binary = new Uint8Array([1, 2, 3, 4]);
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ runId: "local_1" })
        : new Response(binary, {
            status: 200,
            headers: { "Content-Type": "application/octet-stream" },
          })
    );
    const client = new ExecutionClient({ fetch });
    const first = await client.startLocalRun(SCOPE, runDefinition);
    expect(first).toEqual({ runId: "local_1" });
    const second = await client.startLocalRun(SCOPE, runDefinition);
    expect(second instanceof ArrayBuffer).toBe(true);
    if (second instanceof ArrayBuffer) {
      expect([...new Uint8Array(second)]).toEqual([1, 2, 3, 4]);
    }
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${EXPERIMENT_PATH}/startlocalrun`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${EXPERIMENT_PATH}/startlocalrun`);
  });

  test("startRun uploads multipart form data with both required parts", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "remote_1" }));
    const client = new ExecutionClient({ fetch });
    const result = await client.startRun(
      SCOPE,
      {
        runDefinitionFile: "{\"runType\":\"experiment\"}",
        projectZipFile: new Blob([new Uint8Array([80, 75, 3, 4])]),
      },
      { runId: "remote_1" }
    );
    expect(result.runId).toBe("remote_1");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.get("runDefinitionFile")).toBe("{\"runType\":\"experiment\"}");
      expect(body.get("projectZipFile") instanceof Blob).toBe(true);
    }
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${EXPERIMENT_PATH}/startrun`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("runId")).toBe("remote_1");
  });

  test("rejects path traversal, invalid run ids and missing path parameters", async () => {
    const client = new ExecutionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.cancelRunWithUri({ ...SCOPE, workspaceName: "../secret", runId: "abc" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.cancelRunWithUri({ ...SCOPE, runId: "bad/id" })).rejects.toThrow(
      "Invalid run id"
    );
    expect(() => client.buildUrl("/execution/{missing}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new ExecutionClient({ baseUrl: "ftp://example.test" }).buildUrl("/a")).toThrow(
      "Unsupported protocol"
    );
    const client = new ExecutionClient({ baseUrl: "https://example.test/execution/v1.0/" });
    expect(client.buildUrl("/runs", {}, { top: 10, empty: "" }).toString()).toBe(
      "https://example.test/execution/v1.0/runs?top=10"
    );
    expect(client.buildUrl("/runs").origin).toBe("https://example.test");
  });

  test("retries 429 honouring Retry-After and surfaces exhausted 503 as ApiError", async () => {
    const retried = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ runId: "r1" })
    );
    const client = new ExecutionClient({ fetch: retried.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelRunWithUri({ ...SCOPE, runId: "r1" })).resolves.toEqual({
      runId: "r1",
    });
    expect(retried.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ error: { code: "TransientError" } }, 503));
    const failingClient = new ExecutionClient({
      fetch: failing.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failingClient
      .cancelRunWithUri({ ...SCOPE, runId: "r1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "TransientError" } });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { code: "UserError" } }, 404));
    const client = new ExecutionClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.cancelRunWithUri({ ...SCOPE, runId: "r1" })).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new ExecutionClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.cancelRunWithUri({ ...SCOPE, runId: "r1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection and aborts through the caller signal", async () => {
    const injected = new ExecutionClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.cancelRunWithUri({ ...SCOPE, runId: "r1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ExecutionClient({ fetch: aborting, maxRetries: 0 });
    await expect(
      client.cancelRunWithUri({ ...SCOPE, runId: "r1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("resolves async token providers per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "r1" }));
    let counter = 0;
    const client = new ExecutionClient({
      fetch,
      accessToken: async () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.cancelRunWithUri({ ...SCOPE, runId: "r1" });
    await client.cancelRunWithUri({ ...SCOPE, runId: "r1" });
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cancel_run_with_uri handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "demorun_15501234342_0" }));
    const tools = createMcpTools(new ExecutionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cancel_run_with_uri");
    if (!tool) {
      throw new Error("cancel_run_with_uri tool missing");
    }
    const result = await tool.handler({ ...SCOPE, runId: "demorun_15501234342_0" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"runId\":\"demorun_15501234342_0\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${EXPERIMENT_PATH}/runId/demorun_15501234342_0/cancel`
    );
  });

  test("start_snapshot_run validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceError" } }, 401));
    const server = createMcpServer(new ExecutionClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("start_snapshot_run", {
      ...SCOPE,
      runDefinition: {},
      extra: 1,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("start_snapshot_run", {
      ...SCOPE,
      runDefinition: { runType: "experiment" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("start_local_run and start_run handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/startrun") ? json({ runId: "remote_1" }) : json({ runId: "local_1" })
    );
    const server = createMcpServer(new ExecutionClient({ fetch }));
    const local = await server.callTool("start_local_run", {
      ...SCOPE,
      runDefinition: { runType: "experiment" },
    });
    expect(local.isError).toBeUndefined();
    expect(JSON.parse(local.content[0]?.text ?? "{}").runId).toBe("local_1");

    const remote = await server.callTool("start_run", {
      ...SCOPE,
      runDefinitionFile: "{\"runType\":\"experiment\"}",
      projectZipFile: btoa("zip"),
      runId: "remote_1",
    });
    expect(remote.isError).toBeUndefined();
    expect(JSON.parse(remote.content[0]?.text ?? "{}").runId).toBe("remote_1");
    expect(calls.map((call) => new URL(call.url).pathname.split("/").pop())).toEqual([
      "startlocalrun",
      "startrun",
    ]);
    const invalid = await server.callTool("start_run", { ...SCOPE, projectZipFile: btoa("zip") });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ExecutionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-machinelearningservices-execution-2019-08-01-swagger"
    );
    expect(server.version).toBe("2019-08-01");
  });
});
