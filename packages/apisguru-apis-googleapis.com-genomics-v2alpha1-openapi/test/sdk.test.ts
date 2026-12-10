import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v2alpha1/pipelines:run",
      "POST /v2alpha1/workers/{id}:checkIn",
      "POST /v2alpha1/{id}:checkIn",
      "GET /v2alpha1/{name}",
      "POST /v2alpha1/{name}:cancel",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("runPipeline posts the body to /v2alpha1/pipelines:run", async () => {
    const operation = { name: "operations/abc", done: false };
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch, authToken: "secret-token" });
    const result = await client.runPipeline({ pubSubTopic: "projects/p/topics/t" });
    expect(result).toEqual(operation);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://genomics.googleapis.com/v2alpha1/pipelines:run");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ pubSubTopic: "projects/p/topics/t" });
  });

  test("workersCheckIn encodes the id path parameter and forwards system params", async () => {
    const { fetch, calls } = mockFetch(() => json({ deadline: "2024-01-01T00:00:00Z" }));
    const client = createClient({ fetch, key: "api-key" });
    const response = await client.workersCheckIn("vm token 1", { event: { kind: "start" } }, { prettyPrint: true });
    expect(response.deadline).toBe("2024-01-01T00:00:00Z");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2alpha1/workers/vm%20token%201:checkIn");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ event: { kind: "start" } });
  });

  test("projectsWorkersCheckIn targets the project worker path", async () => {
    const { fetch, calls } = mockFetch(() => json({ metadata: { step: 2 } }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.projectsWorkersCheckIn("worker-1", { sosReport: "c29z" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2alpha1/worker-1:checkIn");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ sosReport: "c29z" });
  });

  test("listOperations sends filter and paging query parameters", async () => {
    const payload = { operations: [{ name: "operations/1" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations("projects/p/operations", {
      filter: "done = true",
      pageSize: 25,
      pageToken: "token",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v2alpha1/projects/p/operations");
    expect(url.searchParams.get("filter")).toBe("done = true");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token");
  });

  test("cancelOperation posts to the cancel path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation("operations/42", { name: "operations/42" });
    expect(calls[0]?.url).toBe("https://genomics.googleapis.com/v2alpha1/operations/42:cancel");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "operations/42" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ nextPageToken: "x" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations("projects/p")).resolves.toEqual({ nextPageToken: "x" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.runPipeline({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations("projects/p")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cancelOperation("operations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations("projects/p", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2alpha1/{name}", { name: "a" })).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/v2alpha1/{name}", { name: "../../escape" })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/v2alpha1/{name}", { name: "a%2eb" })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/v2alpha1/{name}", {})).toThrow("Missing required path parameter");
    expect(safe.buildUrl("/v2alpha1/{name}", { name: "operations/1" }).pathname).toBe("/v2alpha1/operations/1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v2alpha1/pipelines:run",
      "POST /v2alpha1/workers/{id}:checkIn",
      "POST /v2alpha1/{id}:checkIn",
      "GET /v2alpha1/{name}",
      "POST /v2alpha1/{name}:cancel",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pipelines_run handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/run" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pipelines_run");
    if (!tool) {
      throw new Error("pipelines_run tool missing");
    }
    const result = await tool.handler({ pubSubTopic: "projects/p/topics/t", prettyPrint: false });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"operations/run\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("prettyPrint")).toBe("false");
  });

  test("check-in tools validate input and reach the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ deadline: "2030-01-01T00:00:00Z" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workers_check_in", {});
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("workers_check_in", { id: "worker-7", events: [{ kind: "pull" }] });
    expect(ok.isError).toBeUndefined();
    const project = await server.callTool("projects_workers_check_in", { id: "worker-8" });
    expect(project.isError).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2alpha1/workers/worker-7:checkIn",
      "/v2alpha1/worker-8:checkIn",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ events: [{ kind: "pull" }] });
  });

  test("operation tools report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "permission denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("projects_operations_cancel", { name: "operations/9" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const listing = await server.callTool("projects_operations_list", { name: "projects/p", pageSize: 999 });
    expect(listing.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
