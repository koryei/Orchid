import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SchedulerClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JobCollectionListResult,
  type JobDefinition,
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

const COLLECTION_LIST: JobCollectionListResult = {
  value: [{ id: "/subscriptions/sub/resourceGroups/rg/jobCollections/jc", location: "West US", name: "jc" }],
};

const JOB: JobDefinition = {
  id: "/subscriptions/sub/resourceGroups/rg/jobCollections/jc/jobs/job",
  name: "job",
  type: "Microsoft.Scheduler/jobCollections/jobs",
  properties: { state: "Enabled" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("SchedulerClient", () => {
  test("jobCollectionsListBySubscription sends api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION_LIST));
    const client = new SchedulerClient({ fetch, accessToken: "token-value" });
    const result = await client.jobCollectionsListBySubscription({ subscriptionId: "sub-1" });
    expect(result).toEqual(COLLECTION_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Scheduler/jobCollections");
    expect(url.searchParams.get("api-version")).toBe("2016-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("jobCollectionsGet encodes path segments and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "my collection" }));
    const client = createClient({ fetch });
    const result = await client.jobCollectionsGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg/one",
      jobCollectionName: "jc?x",
      apiVersion: "2017-01-01",
    });
    expect(result.name).toBe("my collection");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2Fone/providers/Microsoft.Scheduler/jobCollections/jc%3Fx"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-01-01");
  });

  test("jobCollectionsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "jc", location: "West US" }));
    const client = new SchedulerClient({ fetch });
    const created = await client.jobCollectionsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      body: { location: "West US", properties: { sku: { name: "Standard" } } },
    });
    expect(created.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { sku: { name: "Standard" } },
    });
  });

  test("jobCollectionsPatch issues PATCH and jobCollectionsDelete tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "jc" }) : new Response(null, { status: 200 })
    );
    const client = new SchedulerClient({ fetch });
    const patched = await client.jobCollectionsPatch({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      body: { tags: { env: "test" } },
    });
    expect(patched.name).toBe("jc");
    await client.jobCollectionsDelete({ subscriptionId: "sub", resourceGroupName: "rg", jobCollectionName: "jc" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("jobCollectionsEnable and jobCollectionsDisable POST to the action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new SchedulerClient({ fetch });
    await client.jobCollectionsEnable({ subscriptionId: "sub", resourceGroupName: "rg", jobCollectionName: "jc" });
    await client.jobCollectionsDisable({ subscriptionId: "sub", resourceGroupName: "rg", jobCollectionName: "jc" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/enable")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/disable")).toBe(true);
  });

  test("jobsList serialises $top, $skip and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [JOB] }));
    const client = new SchedulerClient({ fetch });
    const result = await client.jobsList({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      top: 10,
      skip: 2,
      filter: "state eq 'Enabled'",
    });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/jobCollections/jc/jobs")).toBe(true);
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Enabled'");
  });

  test("jobsGet, jobsCreateOrUpdate and jobsPatch target the job path", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new SchedulerClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg", jobCollectionName: "jc", jobName: "job" };
    expect((await client.jobsGet(base)).name).toBe("job");
    await client.jobsCreateOrUpdate({ ...base, body: { properties: { state: "Enabled" } } });
    await client.jobsPatch({ ...base, body: { properties: { state: "Disabled" } } });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname.endsWith("/jobCollections/jc/jobs/job")).toBe(true);
    }
  });

  test("jobsDelete, jobsRun and jobsListJobHistory hit their operations", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/history") ? json({ value: [{ name: "h1" }] }) : new Response(null, { status: 200 })
    );
    const client = new SchedulerClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg", jobCollectionName: "jc", jobName: "job" };
    await client.jobsDelete(base);
    await client.jobsRun(base);
    const history = await client.jobsListJobHistory({ ...base, top: 5 });
    expect(history.value).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/jobs/job/run")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION_LIST)
    );
    const client = new SchedulerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.jobCollectionsListBySubscription({ subscriptionId: "sub" })).resolves.toEqual(
      COLLECTION_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new SchedulerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .jobCollectionsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new SchedulerClient({ fetch, maxRetries: 3 });
    await expect(
      client.jobsGet({ subscriptionId: "sub", resourceGroupName: "rg", jobCollectionName: "jc", jobName: "job" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SchedulerClient({ fetch, maxRetries: 0 });
    await expect(client.jobCollectionsListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF injection", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION_LIST));
    const client = new SchedulerClient({ fetch, baseUrl: "ftp://example.test", maxRetries: 0 });
    expect(() => client.buildUrl("/jobs")).toThrow("Unsupported protocol");
    const httpClient = new SchedulerClient({ fetch, maxRetries: 0 });
    await expect(httpClient.jobCollectionsListBySubscription({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(
      httpClient.jobCollectionsListBySubscription({
        subscriptionId: "sub",
        apiVersion: "2016-01-01\r\nX-Evil: 1",
      })
    ).resolves.toBeDefined();
    const headersClient = new SchedulerClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(headersClient.jobCollectionsListBySubscription({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SchedulerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.jobCollectionsListBySubscription({ subscriptionId: "sub", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(15);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/run");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_collections_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION_LIST));
    const tools = createMcpTools(new SchedulerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_collections_list_by_subscription");
    if (!tool) {
      throw new Error("job_collections_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION_LIST));
  });

  test("jobs_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new SchedulerClient({ fetch }));
    const invalid = await server.callTool("jobs_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("jobs_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("jobs_run serialises the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new SchedulerClient({ fetch }));
    const ok = await server.callTool("jobs_run", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });

  test("jobs_create_or_update rejects an invalid body shape", async () => {
    const { fetch } = mockFetch(() => json(JOB));
    const tools = createMcpTools(new SchedulerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "jobs_create_or_update");
    if (!tool) {
      throw new Error("jobs_create_or_update tool missing");
    }
    const bad = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job",
      body: { properties: { state: "Bogus" } },
    });
    expect(bad.isError).toBe(true);
    const good = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job",
      body: { properties: { state: "Enabled" } },
    });
    expect(good.isError).toBeUndefined();
    expect(good.content[0]?.text).toBe(JSON.stringify(JOB));
  });
});
