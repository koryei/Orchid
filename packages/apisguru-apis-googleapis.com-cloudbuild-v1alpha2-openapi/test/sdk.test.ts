import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudBuildClient,
  SDK_ENDPOINTS,
  createClient,
  type WorkerPool,
} from "../src/client.js";
import {
  CreateWorkerPoolInput,
  GetWorkerPoolInput,
  MCP_TOOLS,
  createCreateWorkerPoolTool,
  createGetWorkerPoolTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const WORKER_POOL: WorkerPool = {
  name: "projects/demo/workerPools/pool-a",
  region: "us-central1",
  state: "RUNNING",
  createTime: "2024-01-01T00:00:00Z",
  updateTime: "2024-01-02T00:00:00Z",
  networkConfig: { peeredNetwork: "projects/12345/global/networks/default" },
  workerConfig: { diskSizeGb: "100", machineType: "n1-standard-1" },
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
  test("SDK_ENDPOINTS and MCP_TOOLS cover all six Cloud Build v1alpha2 operations", () => {
    const specKeys = [
      "DELETE /v1alpha2/{name}",
      "GET /v1alpha2/{name}",
      "PATCH /v1alpha2/{name}",
      "POST /v1alpha2/{name}:cancel",
      "GET /v1alpha2/{parent}/workerPools",
      "POST /v1alpha2/{parent}/workerPools",
    ];
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(sdkKeys).toEqual(specKeys);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }

    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(mcpKeys.sort()).toEqual([...specKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("cloudbuild_worker_pools_get")?.path).toBe("/v1alpha2/{name}");
  });
});

describe("CloudBuildClient", () => {
  test("getWorkerPool issues GET against the templated path with common query params", async () => {
    const mock = makeFetch([jsonResponse(WORKER_POOL)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWorkerPool({
      name: "projects/demo/workerPools/pool-a",
      quotaUser: "tester",
      prettyPrint: true,
      alt: "json",
    });

    expect(result.region).toBe("us-central1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://cloudbuild.googleapis.com");
    expect(url.pathname).toBe("/v1alpha2/projects/demo/workerPools/pool-a");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("createWorkerPool posts the worker pool id as a query param and a JSON body", async () => {
    const mock = makeFetch([jsonResponse(WORKER_POOL)]);
    const client = new CloudBuildClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.createWorkerPool({
      parent: "projects/demo",
      workerPoolId: "pool-a",
      body: { region: "us-central1" },
    });

    expect(result.name).toBe("projects/demo/workerPools/pool-a");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1alpha2/projects/demo/workerPools");
    expect(url.searchParams.get("workerPoolId")).toBe("pool-a");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ region: "us-central1" });
  });

  test("updateWorkerPool sends PATCH with an update mask", async () => {
    const mock = makeFetch([jsonResponse(WORKER_POOL)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateWorkerPool({
      name: "projects/demo/workerPools/pool-a",
      updateMask: "region",
      body: { region: "us-central1" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1alpha2/projects/demo/workerPools/pool-a");
    expect(url.searchParams.get("updateMask")).toBe("region");
  });

  test("cancelOperation posts to the colon-suffixed custom method", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.cancelOperation({ name: "projects/demo/operations/op-1", body: {} });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1alpha2/projects/demo/operations/op-1:cancel");
  });

  test("listWorkerPools returns the collection and deleteWorkerPool returns an empty payload", async () => {
    const mock = makeFetch([
      jsonResponse({ workerPools: [WORKER_POOL] }),
      jsonResponse({}),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const listed = await client.listWorkerPools({ parent: "projects/demo" });
    expect(listed.workerPools?.length).toBe(1);
    expect(listed.workerPools?.[0]?.state).toBe("RUNNING");

    const deleted = await client.deleteWorkerPool({ name: "projects/demo/workerPools/pool-a" });
    expect(deleted).toEqual({});
    expect(mock.calls[1]?.method).toBe("DELETE");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/v1alpha2/projects/demo/workerPools/pool-a");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(WORKER_POOL),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getWorkerPool({ name: "projects/demo/workerPools/pool-a" });

    expect(result.name).toBe("projects/demo/workerPools/pool-a");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(WORKER_POOL),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getWorkerPool({ name: "projects/demo/workerPools/pool-a" });

    expect(result.region).toBe("us-central1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWorkerPool({ name: "projects/demo/workerPools/missing" })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWorkerPool({ name: "projects/demo/workerPools/pool-a" })).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  test("rejects unsafe path parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(WORKER_POOL)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getWorkerPool({ name: "../../etc/passwd" })).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("attaches a bearer token from getAccessToken and rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(WORKER_POOL)]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: () => "ya29.token" });
    await client.getWorkerPool({ name: "projects/demo/workerPools/pool-a" });
    expect(mock.calls.length).toBe(1);

    const poisoned = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(poisoned.getWorkerPool({ name: "projects/demo/workerPools/pool-a" })).rejects.toThrow(
      "Invalid CRLF sequence",
    );
  });
});

describe("MCP tool handlers", () => {
  test("cloudbuild_worker_pools_get validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(WORKER_POOL)]);
    const tool = createGetWorkerPoolTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: "projects/demo/workerPools/pool-a" });
    expect(parsed.success).toBe(true);

    const result = (await tool.handler({ name: "projects/demo/workerPools/pool-a" })) as WorkerPool;
    expect(result.workerConfig?.machineType).toBe("n1-standard-1");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1alpha2/projects/demo/workerPools/pool-a");
  });

  test("cloudbuild_worker_pools_create handler posts the body through the SDK", async () => {
    const mock = makeFetch([jsonResponse(WORKER_POOL)]);
    const tool = createCreateWorkerPoolTool({ fetch: mock.fetch });
    const result = (await tool.handler({
      parent: "projects/demo",
      workerPoolId: "pool-a",
      body: { region: "us-central1" },
    })) as WorkerPool;

    expect(result.state).toBe("RUNNING");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ region: "us-central1" });
  });

  test("tool schemas reject empty identifiers and unknown properties", () => {
    expect(GetWorkerPoolInput.safeParse({ name: "" }).success).toBe(false);
    expect(GetWorkerPoolInput.safeParse({ name: "projects/demo/workerPools/pool-a", extra: 1 }).success).toBe(false);
    expect(CreateWorkerPoolInput.safeParse({ parent: "projects/demo", alt: "xml" }).success).toBe(false);
    expect(CreateWorkerPoolInput.safeParse({ parent: "projects/demo", alt: "json" }).success).toBe(true);
  });
});
