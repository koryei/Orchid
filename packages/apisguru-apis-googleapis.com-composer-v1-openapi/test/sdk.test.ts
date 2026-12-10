import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const ENV = "projects/demo/locations/us-central1/environments/env-1";
const OP = "projects/demo/locations/us-central1/operations/op-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("POST /v1/{environment}:databaseFailover");
    expect(keys).toContain("GET /v1/{parent}/workloads");
    expect(keys).toContain("PUT /v1/{name}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("composer."))).toBe(true);
  });
});

describe("path expansion", () => {
  test("encodes segments but keeps resource-name slashes", () => {
    expect(expandPath("/v1/{name}", { name: ENV })).toBe(`/v1/${ENV}`);
    expect(expandPath("/v1/{environment}:saveSnapshot", { environment: ENV })).toBe(
      `/v1/${ENV}:saveSnapshot`
    );
  });

  test("rejects missing and traversal parameters", () => {
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/v1/{name}", { name: "a/../b" })).toThrow("Invalid path segment");
  });
});

describe("OrchidClient", () => {
  test("listEnvironments sends GET with paging query and bearer auth", async () => {
    const payload = { environments: [{ name: ENV, state: "RUNNING" }], nextPageToken: "t2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc", queryDefaults: { prettyPrint: false } });
    const result = await client.listEnvironments("projects/demo/locations/us-central1", {
      pageSize: 5,
      pageToken: "t1",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://composer.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/locations/us-central1/environments");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("executeAirflowCommand posts a JSON body to the colon-verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({ executionId: "exec-1", pod: "airflow-0" }));
    const client = createClient({ fetch });
    const result = await client.executeAirflowCommand(ENV, {
      command: "dags",
      subcommand: "list",
      parameters: ["--verbose"],
    });
    expect(result.executionId).toBe("exec-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${ENV}:executeAirflowCommand`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      command: "dags",
      subcommand: "list",
      parameters: ["--verbose"],
    });
  });

  test("fetchDatabaseProperties uses GET without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ primaryGceZone: "us-central1-a" }));
    const client = new OrchidClient({ fetch });
    const result = await client.fetchDatabaseProperties(ENV);
    expect(result.primaryGceZone).toBe("us-central1-a");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("patchEnvironment forwards updateMask as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OP, done: false }));
    const client = new OrchidClient({ fetch });
    await client.patchEnvironment(ENV, { labels: { team: "data" } }, { updateMask: "labels" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(`/v1/${ENV}`);
    expect(url.searchParams.get("updateMask")).toBe("labels");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ labels: { team: "data" } });
  });

  test("deleteOperation sends DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteOperation(OP)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${OP}`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ workloads: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkloads(ENV)).resolves.toEqual({ workloads: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation(OP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createEnvironment("projects/demo/locations/us-central1", {})).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listImageVersions("projects/demo/locations/us-central1")).rejects.toThrow(
      "Malformed JSON response"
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
    await expect(client.getOperation(OP, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.getOperation(OP)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_workloads handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ workloads: [{ name: "wf-1", type: "SCHEDULER" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_workloads");
    if (!tool) {
      throw new Error("list_workloads tool missing");
    }
    const result = await tool.handler({ parent: ENV, filter: "type=SCHEDULER", pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      workloads: [{ name: "wf-1", type: "SCHEDULER" }],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${ENV}/workloads`);
    expect(url.searchParams.get("filter")).toBe("type=SCHEDULER");
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("save_snapshot validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("save_snapshot", { environment: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("save_snapshot", {
      environment: ENV,
      body: { snapshotLocation: "gs://bucket/snapshots" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ snapshotLocation: "gs://bucket/snapshots" });
  });

  test("patch_environment handler maps the body into the SDK request", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OP, done: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("patch_environment", {
      name: ENV,
      updateMask: "labels.team",
      body: { labels: { team: "data" } },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("labels.team");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ labels: { team: "data" } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
