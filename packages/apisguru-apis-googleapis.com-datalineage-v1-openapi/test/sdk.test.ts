import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataLineageClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const RUN_NAME = "projects/p1/locations/us/processes/proc1/runs/run1";

describe("SDK endpoint manifest", () => {
  test("declares 13 unique operations covering every spec method/path", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has("DELETE /v1/{name}")).toBe(true);
    expect(keys.has("POST /v1/{parent}:searchLinks")).toBe(true);
  });
});

describe("DataLineageClient", () => {
  test("gets a lineage event and preserves the resource name path", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: `${RUN_NAME}/lineageEvents/ev1`, startTime: "2024-01-01T00:00:00Z" }) },
    ]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch });
    const event = await client.getLineageEvent(`${RUN_NAME}/lineageEvents/ev1`);
    expect(event.startTime).toBe("2024-01-01T00:00:00Z");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${RUN_NAME}/lineageEvents/ev1`);
  });

  test("deletes a lineage event with the allowMissing query parameter", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = new DataLineageClient({ baseUrl: "https://lineage.test", fetch });
    await client.deleteLineageEvent(`${RUN_NAME}/lineageEvents/ev1`, { allowMissing: true, prettyPrint: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("allowMissing")).toBe("true");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("creates a lineage event with a JSON body and request id", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: `${RUN_NAME}/lineageEvents/ev2` }) },
    ]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch, token: "secret" });
    const created = await client.createLineageEvent(
      RUN_NAME,
      { startTime: "2024-02-02T00:00:00Z", links: [{ source: { fullyQualifiedName: "src" }, target: { fullyQualifiedName: "dst" } }] },
      { requestId: "req-1" }
    );
    expect(created.name).toBe(`${RUN_NAME}/lineageEvents/ev2`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("requestId")).toBe("req-1");
    expect(JSON.parse(calls[0]?.body ?? "{}").startTime).toBe("2024-02-02T00:00:00Z");
  });

  test("patches a run through the shared /v1/{name} template", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: RUN_NAME, state: "COMPLETED" }) }]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch });
    const run = await client.patchRun(RUN_NAME, { state: "COMPLETED" }, { updateMask: "state" });
    expect(run.state).toBe("COMPLETED");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("state");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ state: "COMPLETED" });
  });

  test("cancels an operation with the colon verb suffix", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch });
    await client.cancelOperation("projects/p1/locations/us/operations/op1", {});
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/locations/us/operations/op1:cancel");
  });

  test("lists operations with filter and pagination", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ operations: [{ name: "op1", done: true }], nextPageToken: "t2" }) },
    ]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch });
    const page = await client.listOperations("projects/p1/locations/us", { filter: "done", pageSize: 5 });
    expect(page.nextPageToken).toBe("t2");
    expect(page.operations?.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p1/locations/us/operations");
    expect(url.searchParams.get("filter")).toBe("done");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("searches links with a request body", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ links: [{ name: "projects/p1/locations/us/links/l1" }] }) },
    ]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch });
    const response = await client.searchLinks("projects/p1/locations/us", {
      source: { fullyQualifiedName: "bigquery:src" },
      pageSize: 10,
    });
    expect(response.links?.length).toBe(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/locations/us:searchLinks");
    expect(JSON.parse(calls[0]?.body ?? "{}").source.fullyQualifiedName).toBe("bigquery:src");
  });

  test("batch searches link processes", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ processLinks: [{ process: "projects/p1/locations/us/processes/x" }] }) },
    ]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch });
    const response = await client.batchSearchLinkProcesses("projects/p1/locations/us", {
      links: ["projects/p1/locations/us/links/l1"],
    });
    expect(response.processLinks?.[0]?.process).toBe("projects/p1/locations/us/processes/x");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/locations/us:batchSearchLinkProcesses");
  });

  test("lists processes and runs", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ processes: [{ name: "proc1" }] }) },
      { body: JSON.stringify({ runs: [{ name: "run1" }] }) },
    ]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch });
    const processes = await client.listProcesses("projects/p1/locations/us", { pageSize: 1 });
    const runs = await client.listRuns("projects/p1/locations/us/processes/proc1", { pageToken: "abc" });
    expect(processes.processes?.[0]?.name).toBe("proc1");
    expect(runs.runs?.[0]?.name).toBe("run1");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pageToken")).toBe("abc");
  });

  test("rejects traversal and empty path segments", () => {
    expect(() => buildUrl("https://lineage.test", "/v1/{name}", { name: "projects/../secrets" })).toThrow();
    expect(() => buildUrl("https://lineage.test", "/v1/{name}", { name: "projects//x" })).toThrow();
    expect(() => buildUrl("https://lineage.test", "/v1/{name}", { name: "projects/\r\nx" })).toThrow();
    expect(buildUrl("https://lineage.test", "/v1/{name}", { name: "projects/p1/locations/us" }).pathname).toBe(
      "/v1/projects/p1/locations/us"
    );
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ name: "ok" }) },
    ]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch, baseDelayMs: 1 });
    const event = await client.getLineageEvent(RUN_NAME);
    expect(event.name).toBe("ok");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: 404 } }) }]);
    const client = createClient({ baseUrl: "https://lineage.test", fetch, baseDelayMs: 1 });
    const failure = client.getLineageEvent("projects/p1/locations/us/processes/x/runs/y/lineageEvents/z");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: "https://lineage.test", fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listRuns("projects/p1/locations/us")).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("lists tools without leaking handlers", () => {
    const listed = listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(listed[0]?.name).toBe("datalineage_lineageEvents_delete");
    expect(Object.keys(listed[0] ?? {}).includes("handler")).toBe(false);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: RUN_NAME, state: "STARTED" }) }]);
    const context = createToolContext({ baseUrl: "https://lineage.test", fetch });
    const result = await callTool("datalineage_runs_create", { parent: "projects/p1/locations/us", body: {} }, context);
    expect(result).toEqual({ name: RUN_NAME, state: "STARTED" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/locations/us/runs");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://lineage.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("datalineage_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("datalineage_lineageEvents_get", { name: "" }, context)).rejects.toThrow();
    await expect(callTool("datalineage_lineageEvents_get", { name: "a", extra: 1 }, context)).rejects.toThrow();
  });

  test("runs the searchLinks tool with a strict body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ links: [] }) }]);
    const context = createToolContext({ baseUrl: "https://lineage.test", fetch });
    const result = await callTool(
      "datalineage_searchLinks",
      { parent: "projects/p1/locations/us", body: { target: { fullyQualifiedName: "bigquery:t" } } },
      context
    );
    expect(result).toEqual({ links: [] });
    expect(JSON.parse(calls[0]?.body ?? "{}").target.fullyQualifiedName).toBe("bigquery:t");
  });
});
