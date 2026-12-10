import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SchedulerClient,
  createClient,
  type FetchLike,
  type JobCollectionDefinition,
  type JobDefinition,
  type JobHistoryListResult,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-scheduler";
const COLLECTION = "mycollection";
const JOB = "myjob";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/disable",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/enable",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/history",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/run",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SchedulerClient", () => {
  test("listJobCollectionsBySubscription targets the management host with api-version", async () => {
    const payload = { value: [{ name: COLLECTION, location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SchedulerClient({ fetch, token: "secret-token" });
    const result = await client.listJobCollectionsBySubscription(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Scheduler/jobCollections`);
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listJobs forwards $top, $skip and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listJobs(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, { top: 25, skip: 5, filter: "state eq 'Enabled'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Scheduler/jobCollections/${COLLECTION}/jobs`
    );
    expect(url.searchParams.get("$top")).toBe("25");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Enabled'");
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
  });

  test("listJobHistory forwards paging parameters and decodes the payload", async () => {
    const history: JobHistoryListResult = {
      value: [{ name: "history-1", properties: { status: "Completed", retryCount: 1 } }],
    };
    const { fetch, calls } = mockFetch(() => json(history));
    const client = new SchedulerClient({ fetch });
    const result = await client.listJobHistory(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, JOB, { top: 10, skip: 0 });
    expect(result).toEqual(history);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/jobs/${JOB}/history`)).toBe(true);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  test("createOrUpdateJobCollection sends the JSON body and returns the definition", async () => {
    const definition: JobCollectionDefinition = {
      location: "westus",
      properties: { sku: { name: "Standard" }, state: "Enabled", quota: { maxJobCount: 50 } },
    };
    const { fetch, calls } = mockFetch(() => json(definition));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateJobCollection(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, definition);
    expect(created).toEqual(definition);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(definition);
  });

  test("patchJob sends PATCH and deleteJob resolves on 200", async () => {
    const job: JobDefinition = { properties: { state: "Disabled" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(job) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    const patched = await client.patchJob(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, JOB, job);
    expect(patched).toEqual(job);
    expect(calls[0]?.method).toBe("PATCH");
    await expect(client.deleteJob(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, JOB)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("enable, disable and run post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await client.enableJobCollection(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION);
    await client.disableJobCollection(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION);
    await client.runJob(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION, JOB);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/enable")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/disable")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith(`/jobs/${JOB}/run`)).toBe(true);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const collections = { value: [{ name: COLLECTION }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collections)
    );
    const client = new SchedulerClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listJobCollectionsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(collections);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SchedulerClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getJobCollection(SUBSCRIPTION, RESOURCE_GROUP, COLLECTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SchedulerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getJob(SUBSCRIPTION, "../secrets", COLLECTION, JOB)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SchedulerClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listJobCollectionsBySubscription(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new SchedulerClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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

  test("job_collections_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: COLLECTION }] }));
    const tools = createMcpTools(new SchedulerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_collections_list_by_subscription");
    if (!tool) {
      throw new Error("job_collections_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"mycollection\"}]}");
  });

  test("jobs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SchedulerClient({ fetch }));
    const invalid = await server.callTool("jobs_get", { subscriptionId: "", resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("jobs_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobCollectionName: COLLECTION,
      jobName: JOB,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("jobs_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB }));
    const server = createMcpServer(new SchedulerClient({ fetch }));
    const result = await server.callTool("jobs_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobCollectionName: COLLECTION,
      jobName: JOB,
      body: { properties: { state: "Enabled" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: "Enabled" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
