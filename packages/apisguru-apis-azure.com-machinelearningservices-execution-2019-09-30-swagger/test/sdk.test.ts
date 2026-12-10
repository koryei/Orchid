import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

const ws = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "demo_resource_group",
  workspaceName: "demo_workspace",
  experimentName: "demo_experiment",
};

const PREFIX =
  "/execution/v1.0/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/demo_resource_group/providers/Microsoft.MachineLearningServices/workspaces/demo_workspace/experiments/demo_experiment";

const PREFIX_TEMPLATE =
  "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}";

describe("SDK endpoint manifest", () => {
  test("covers all four OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toEqual([
      { method: "POST", path: `${PREFIX_TEMPLATE}/runId/{runId}/cancel`, operationId: "Runs_CancelRunWithUri" },
      { method: "POST", path: `${PREFIX_TEMPLATE}/snapshotrun`, operationId: "Runs_StartSnapshotRun" },
      { method: "POST", path: `${PREFIX_TEMPLATE}/startlocalrun`, operationId: "Runs_StartLocalRun" },
      { method: "POST", path: `${PREFIX_TEMPLATE}/startrun`, operationId: "Runs_StartRun" },
    ]);
  });
});

describe("OrchidClient", () => {
  test("cancelRun posts to the runId cancel path and decodes the run id", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "demorun_15501234342_0" }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.cancelRun({ ...ws, runId: "demorun_15501234342_0" });
    expect(result).toEqual({ runId: "demorun_15501234342_0" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://azure.local${PREFIX}/runId/demorun_15501234342_0/cancel`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("startSnapshotRun forwards runId query and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "snap_1" }));
    const client = createClient({ fetch });
    const result = await client.startSnapshotRun({
      ...ws,
      runId: "snap_1",
      body: { snapshotId: "11111111-1111-1111-1111-111111111111", runType: "experiment" },
    });
    expect(result.runId).toBe("snap_1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PREFIX}/snapshotrun`);
    expect(url.searchParams.get("runId")).toBe("snap_1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      snapshotId: "11111111-1111-1111-1111-111111111111",
      runType: "experiment",
    });
  });

  test("startLocalRun returns raw bytes", async () => {
    const { fetch, calls } = mockFetch(() => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const client = new OrchidClient({ fetch });
    const bytes = await client.startLocalRun({ ...ws, body: { runType: "local" } });
    expect(Array.from(bytes)).toEqual([1, 2, 3]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PREFIX}/startlocalrun`);
    expect(url.searchParams.has("runId")).toBe(false);
  });

  test("startRun sends multipart form data with both required files", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "multipart_1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.startRun({
      ...ws,
      runId: "multipart_1",
      runDefinitionFile: "{\"runType\":\"experiment\"}",
      projectZipFile: "UEsDBAo=",
    });
    expect(result.runId).toBe("multipart_1");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.get("runDefinitionFile")).toBe("{\"runType\":\"experiment\"}");
      expect(body.get("projectZipFile")).toBe("UEsDBAo=");
    }
    expect(new URL(calls[0]?.url ?? "").searchParams.get("runId")).toBe("multipart_1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ runId: "r1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelRun({ ...ws, runId: "r1" })).resolves.toEqual({ runId: "r1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "TransientError" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.cancelRun({ ...ws, runId: "r1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "TransientError" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "UserError" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.startSnapshotRun({ ...ws, body: {} })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cancelRun({ ...ws, runId: "r1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.cancelRun({ ...ws, runId: "r1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and encodes query params", () => {
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl("/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl("relative", { q: 1, skip: undefined, empty: "" });
    expect(url.pathname).toBe("/relative");
    expect(url.searchParams.get("q")).toBe("1");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `POST ${PREFIX_TEMPLATE}/runId/{runId}/cancel`,
      `POST ${PREFIX_TEMPLATE}/snapshotrun`,
      `POST ${PREFIX_TEMPLATE}/startlocalrun`,
      `POST ${PREFIX_TEMPLATE}/startrun`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("runs_cancel_run_with_uri handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ runId: "r9" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "runs_cancel_run_with_uri");
    if (!tool) {
      throw new Error("runs_cancel_run_with_uri tool missing");
    }
    const result = await tool.handler({ ...ws, runId: "r9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"runId\":\"r9\"}");
  });

  test("runs_start_run handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "UserError" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("runs_start_run", { ...ws, runDefinitionFile: "", projectZipFile: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("runs_start_run", {
      ...ws,
      runDefinitionFile: "{}",
      projectZipFile: "UEsDBAo=",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("runs_start_snapshot_run rejects an invalid runId pattern", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("runs_start_snapshot_run", { ...ws, runId: "-bad id", runDefinition: {} });
    expect(result.isError).toBe(true);
    const ok = await server.callTool("runs_start_snapshot_run", { ...ws, runDefinition: { runType: "experiment" } });
    expect(ok.isError).toBeUndefined();
  });

  test("runs_start_local_run reports the byte length of the streamed response", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => new Response(new Uint8Array([7, 8, 9, 10]))).fetch })
    );
    const result = await server.callTool("runs_start_local_run", { ...ws, runDefinition: {} });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"byteLength\":4}");
  });

  test("unknown tools return an error result and listTools reports all operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.name).toContain("machinelearningservices");
  });
});
