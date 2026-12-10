import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HyperDriveClient,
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

const ARM_SCOPE =
  "subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/demo_resource_group/providers/Microsoft.MachineLearningServices/workspaces/demo_workspace/experiments/demo_experiment";

const EXPERIMENT = {
  all_jobs_generated: false,
  cancellation_requested: false,
  created: "2019-05-23T20:00:00.0Z",
  created_by_user_id: 0,
  experiment_id: "demo_experiment_1",
  hyperdrive_run_id: "",
  modified: "2019-05-23T20:00:00.0Z",
  name: "demo_experiment",
  platform: "AML",
  platform_config: {},
  generator_config: { name: "BAYESIANOPTIMIZATION", parameter_space: { "--param1": ["uniform", [0, 1]] } },
  policy_config: { name: "DEFAULT" },
  primary_metric_config: { goal: "MAXIMIZE", name: "accuracy" },
  max_concurrent_jobs: 1,
  max_duration_minutes: 10080,
  max_total_jobs: 4,
  status: "Running",
  study_id: 0,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /hyperdrive/v1.0/{armScope}/runs",
      "POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("HyperDriveClient", () => {
  test("createExperiment posts multipart form data to the runs endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 201, result: EXPERIMENT }, 201));
    const client = new HyperDriveClient({ fetch });
    const config = JSON.stringify({ name: "demo_experiment", user: "demo@example.com" });
    const response = await client.createExperiment({ armScope: ARM_SCOPE, config });

    expect(response.code).toBe(201);
    expect(response.result.experiment_id).toBe("demo_experiment_1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`/hyperdrive/v1.0/${ARM_SCOPE}/runs`);
    const form = calls[0]?.body as FormData;
    expect(form instanceof FormData).toBe(true);
    expect(await (form.get("config") as Blob).text()).toBe(config);
  });

  test("cancelExperiment encodes the run id and forwards the RunHistoryHost header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: 200, result: "Cancellation requested for demorun_1558388311" })
    );
    const client = createClient({ fetch });
    const response = await client.cancelExperiment({
      armScope: ARM_SCOPE,
      runId: "demorun_1558388311",
      runHistoryHost: "https://history.azure.local",
    });

    expect(response).toEqual({ code: 200, result: "Cancellation requested for demorun_1558388311" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("RunHistoryHost")).toBe("https://history.azure.local");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/hyperdrive/v1.0/${ARM_SCOPE}/runs/demorun_1558388311/cancel`
    );
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ code: 200, result: "ok" })
    );
    const client = new HyperDriveClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelExperiment({ armScope: ARM_SCOPE, runId: "r1" })).resolves.toEqual({
      code: 200,
      result: "ok",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new HyperDriveClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .createExperiment({ armScope: ARM_SCOPE, config: "{}" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad config" }, 400));
    const client = new HyperDriveClient({ fetch, maxRetries: 3 });
    await expect(
      client.createExperiment({ armScope: ARM_SCOPE, config: "{}" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new HyperDriveClient({ fetch, maxRetries: 0 });
    await expect(client.cancelExperiment({ armScope: ARM_SCOPE, runId: "r1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects cross-origin and unsupported base URLs", () => {
    expect(() => new HyperDriveClient({ baseUrl: "ftp://example.test" }).buildUrl("/runs")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new HyperDriveClient({ baseUrl: "https://azure.local" }).buildUrl("//evil.test/runs")
    ).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ code: 200, result: "ok" }));
    const client = new HyperDriveClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.cancelExperiment({ armScope: ARM_SCOPE, runId: "r1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new HyperDriveClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.cancelExperiment({ armScope: ARM_SCOPE, runId: "r1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /hyperdrive/v1.0/{armScope}/runs",
      "POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create experiment tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 201, result: EXPERIMENT }, 201));
    const tools = createMcpTools(new HyperDriveClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hyperparameter_tuning_create_experiment");
    if (!tool) {
      throw new Error("create experiment tool missing");
    }
    const result = await tool.handler({ armScope: ARM_SCOPE, config: '{"user":"demo"}' });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.code).toBe(201);
    expect(calls).toHaveLength(1);
  });

  test("cancel experiment tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new HyperDriveClient({ fetch }));
    const invalid = await server.callTool("hyperparameter_tuning_cancel_experiment", {
      armScope: "",
      runId: "r1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("hyperparameter_tuning_cancel_experiment", {
      armScope: ARM_SCOPE,
      runId: "r1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new HyperDriveClient({ fetch: mockFetch(() => json({ code: 200, result: "ok" })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
