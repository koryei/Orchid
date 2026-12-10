import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudBuildClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CreateWorkerPoolInput,
  MCP_TOOLS,
  createCreateWorkerPoolTool,
  createListWorkerPoolsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SAMPLE_POOL = {
  name: "projects/p1/workerPools/wp1",
  projectId: "p1",
  regions: ["us-central1"],
  status: "RUNNING",
  workerCount: "2",
  workerConfig: { machineType: "n1-standard-1", tag: "worker" },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all six Cloud Build operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("DELETE /v1alpha1/{name}");
    expect(keys).toContain("GET /v1alpha1/{name}");
    expect(keys).toContain("PATCH /v1alpha1/{name}");
    expect(keys).toContain("POST /v1alpha1/{name}:cancel");
    expect(keys).toContain("GET /v1alpha1/{parent}/workerPools");
    expect(keys).toContain("POST /v1alpha1/{parent}/workerPools");
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const match = SDK_ENDPOINTS.find(
        (entry) => entry.method === tool.method && entry.path === tool.path
      );
      expect(match).toBeDefined();
      expect(match?.operationId).toBe(tool.operationId);
    }
    expect(findTool("list_worker_pools")?.method).toBe("GET");
  });
});

describe("CloudBuildClient", () => {
  test("lists worker pools for a parent project", async () => {
    const mock = makeFetch([jsonResponse({ workerPools: [SAMPLE_POOL] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWorkerPools("projects/p1");

    expect(result.workerPools?.length).toBe(1);
    expect(result.workerPools?.[0]?.name).toBe("projects/p1/workerPools/wp1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://cloudbuild.googleapis.com");
    expect(url.pathname).toBe("/v1alpha1/projects/p1/workerPools");
  });

  test("gets a worker pool and forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_POOL)]);
    const client = new CloudBuildClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getWorkerPool("projects/p1/workerPools/wp1", {
      prettyPrint: true,
      fields: "name,status",
    });

    expect(result.status).toBe("RUNNING");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/p1/workerPools/wp1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("fields")).toBe("name,status");
  });

  test("creates a worker pool with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_POOL)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.createWorkerPool("projects/p1", { name: "wp1" });

    expect(result.projectId).toBe("p1");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify({ name: "wp1" }));
    expect(new URL(call?.url ?? "").pathname).toBe("/v1alpha1/projects/p1/workerPools");
  });

  test("patches and deletes a worker pool", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_POOL), jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const patched = await client.patchWorkerPool("projects/p1/workerPools/wp1", { workerCount: "3" });
    expect(patched.name).toBe("projects/p1/workerPools/wp1");
    const deleted = await client.deleteWorkerPool("projects/p1/workerPools/wp1");
    expect(deleted).toEqual({});
    expect(mock.calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("cancels a long-running operation", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.cancelOperation("operations/op-1", {});

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1alpha1/operations/op-1:cancel");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_POOL),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getWorkerPool("projects/p1/workerPools/wp1");

    expect(result.status).toBe("RUNNING");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_POOL),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listWorkerPools("projects/p1");

    expect(mock.calls.length).toBe(3);
    expect(result.workerPools).toBeUndefined();
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWorkerPool("projects/p1/workerPools/missing")).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWorkerPool("projects/p1/workerPools/wp1")).rejects.toBeInstanceOf(
      ApiError
    );
  });
});

describe("MCP tool handlers", () => {
  test("list_worker_pools handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ workerPools: [SAMPLE_POOL] })]);
    const tool = createListWorkerPoolsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ parent: "projects/p9" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.workerPools?.[0]?.projectId).toBe("p1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1alpha1/projects/p9/workerPools");
  });

  test("create_worker_pool handler posts the validated body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_POOL)]);
    const tool = createCreateWorkerPoolTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      parent: "projects/p1",
      body: { name: "wp1", workerCount: "2" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.name).toBe("projects/p1/workerPools/wp1");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ name: "wp1", workerCount: "2" }));
  });

  test("schemas reject empty path parameters and unknown properties", () => {
    expect(CreateWorkerPoolInput.safeParse({ parent: "", body: {} }).success).toBe(false);
    expect(
      CreateWorkerPoolInput.safeParse({ parent: "projects/p1", body: {}, unexpected: true }).success
    ).toBe(false);
  });

  test("tools expose strict Zod schemas for common query parameters", () => {
    const tool = findTool("get_worker_pool");
    expect(tool).toBeDefined();
    const invalid = tool?.inputSchema.safeParse({
      name: "projects/p1/workerPools/wp1",
      query: { alt: "yaml" },
    });
    expect(invalid?.success).toBe(false);
    const valid = tool?.inputSchema.safeParse({
      name: "projects/p1/workerPools/wp1",
      query: { alt: "json", prettyPrint: false },
    });
    expect(valid?.success).toBe(true);
  });
});
