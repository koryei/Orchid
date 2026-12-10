import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type HyperDriveCreateExperiment,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ARM_SCOPE =
  "subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/demo_resource_group/providers/Microsoft.MachineLearningServices/workspaces/demo_workspace/experiments/demo_experiment";

const CREATE_CONFIG: HyperDriveCreateExperiment = {
  user: "demo@example.com",
  name: "demo_experiment",
  platform: "AML",
  platform_config: {},
  max_total_jobs: 4,
  max_concurrent_jobs: 1,
  max_duration_minutes: 10080,
  generator_config: {
    name: "BAYESIANOPTIMIZATION",
    parameter_space: { "--param1": ["uniform", [0, 1]] },
  },
  policy_config: { name: "Default" },
  primary_metric_config: { goal: "MAXIMIZE", name: "accuracy" },
};

const EXPERIMENT_RESULT = {
  code: 201,
  result: {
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
    generator_config: CREATE_CONFIG.generator_config,
    policy_config: CREATE_CONFIG.policy_config,
    primary_metric_config: CREATE_CONFIG.primary_metric_config,
    status: "Running",
    study_id: 0,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /hyperdrive/v1.0/{armScope}/runs",
      "POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createExperiment posts a multipart config document to the runs collection", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT_RESULT, 201));
    const client = new OrchidClient({ fetch });
    const response = await client.createExperiment({ armScope: ARM_SCOPE, config: CREATE_CONFIG });
    expect(response.result.experiment_id).toBe("demo_experiment_1");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`https://azure.local/hyperdrive/v1.0/${ARM_SCOPE}/runs`);
    expect(call?.headers.get("Accept")).toBe("application/json");
    const contentType = call?.headers.get("Content-Type") ?? "";
    expect(contentType.startsWith("multipart/form-data; boundary=")).toBe(true);
    const boundary = contentType.split("boundary=")[1] ?? "";
    expect(call?.body).toContain(`--${boundary}`);
    expect(call?.body).toContain('Content-Disposition: form-data; name="config"; filename="config.json"');
    expect(call?.body).toContain(JSON.stringify(CREATE_CONFIG));
  });

  test("createExperiment accepts a pre-serialized config string", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT_RESULT, 201));
    const client = createClient({ fetch });
    await client.createExperiment({ armScope: ARM_SCOPE, config: JSON.stringify(CREATE_CONFIG) });
    expect(calls[0]?.body).toContain(JSON.stringify(CREATE_CONFIG));
  });

  test("cancelExperiment posts to the run cancel route and forwards RunHistoryHost", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: 200, result: "Cancellation requested for demorun_1558388311" })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.cancelExperiment({
      armScope: ARM_SCOPE,
      runId: "demorun_1558388311",
      runHistoryHost: "history.azure.local",
    });
    expect(response.code).toBe(200);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://azure.local/hyperdrive/v1.0/${ARM_SCOPE}/runs/demorun_1558388311/cancel`);
    expect(calls[0]?.headers.get("RunHistoryHost")).toBe("history.azure.local");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("sends the OAuth bearer token supplied by getToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 200, result: "ok" }));
    const client = new OrchidClient({ fetch, getToken: () => "token-value" });
    await client.cancelExperiment({ armScope: ARM_SCOPE, runId: "run-1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" }) : json({ code: 200, result: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.cancelExperiment({ armScope: ARM_SCOPE, runId: "run-1" })).resolves.toEqual({
      code: 200,
      result: "ok",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.cancelExperiment({ armScope: ARM_SCOPE, runId: "run-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createExperiment({ armScope: ARM_SCOPE, config: CREATE_CONFIG })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cancelExperiment({ armScope: ARM_SCOPE, runId: "run-1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.cancelExperiment({ armScope: ARM_SCOPE, runId: "run-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and traversal in path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/runs")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(safe.cancelExperiment({ armScope: ARM_SCOPE, runId: "../escape" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(safe.cancelExperiment({ armScope: "subscriptions/../secrets", runId: "run-1" })).rejects.toThrow(
      "Unsafe armScope segment"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /hyperdrive/v1.0/{armScope}/runs",
      "POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT_RESULT, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hyper_drive_create_experiment");
    if (!tool) {
      throw new Error("hyper_drive_create_experiment tool missing");
    }
    const result = await tool.handler({ armScope: ARM_SCOPE, config: CREATE_CONFIG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").result.experiment_id).toBe("demo_experiment_1");
    expect(calls).toHaveLength(1);
  });

  test("cancel tool handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("hyper_drive_cancel_experiment", { armScope: ARM_SCOPE });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("hyper_drive_cancel_experiment", { armScope: ARM_SCOPE, runId: "run-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("cancel tool returns the service message on success", async () => {
    const { fetch } = mockFetch(() => json({ code: 200, result: "Cancellation requested for run-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("hyper_drive_cancel_experiment", { armScope: ARM_SCOPE, runId: "run-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").result).toBe("Cancellation requested for run-1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
