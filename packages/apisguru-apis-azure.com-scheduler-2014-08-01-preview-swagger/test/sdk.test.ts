import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const COLLECTION =
  "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Scheduler/jobCollections/jc";
const JOB = `${COLLECTION}/jobs/job1`;

const collection = {
  id: COLLECTION,
  location: "West US",
  name: "jc",
  properties: { sku: { name: "Standard" }, state: "Enabled" },
  type: "Microsoft.Scheduler/jobCollections",
};

const job = {
  id: JOB,
  name: "job1",
  properties: {
    state: "Enabled",
    action: { type: "Https", request: { uri: "https://example.test", method: "GET" } },
    recurrence: { frequency: "Hour", interval: 1 },
  },
  type: "Microsoft.Scheduler/jobs",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()).toEqual(
      [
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
      ].sort()
    );
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listJobCollectionsBySubscription targets the subscription collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [collection], nextLink: null }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const result = await client.listJobCollectionsBySubscription();
    expect(result.value?.[0]?.name).toBe("jc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Scheduler/jobCollections");
    expect(url.searchParams.get("api-version")).toBe("2014-08-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listJobCollectionsByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.listJobCollectionsByResourceGroup("rg");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Scheduler/jobCollections"
    );
  });

  test("getJobCollection sends the bearer token and returns the collection", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-123" });
    const result = await client.getJobCollection("rg", "jc");
    expect(result.name).toBe("jc");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COLLECTION);
  });

  test("createOrUpdateJobCollection PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(collection, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.createOrUpdateJobCollection("rg", "jc", {
      location: "West US",
      properties: { sku: { name: "Standard" } },
    });
    expect(result.name).toBe("jc");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { sku: { name: "Standard" } },
    });
  });

  test("patchJobCollection PATCHes and deleteJobCollection resolves void on empty 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(collection) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const patched = await client.patchJobCollection("rg", "jc", { tags: { env: "test" } });
    expect(patched.name).toBe("jc");
    await expect(client.deleteJobCollection("rg", "jc")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("enableJobCollection and disableJobCollection POST to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.enableJobCollection("rg", "jc")).resolves.toBeUndefined();
    await expect(client.disableJobCollection("rg", "jc")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION}/enable`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${COLLECTION}/disable`);
  });

  test("listJobs forwards $top, $skip and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [job] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listJobs("rg", "jc", { top: 5, skip: 2, filter: "state eq 'Enabled'" });
    expect(result.value?.[0]?.name).toBe("job1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION}/jobs`);
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Enabled'");
  });

  test("getJob hits the job path", async () => {
    const { fetch, calls } = mockFetch(() => json(job));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.getJob("rg", "jc", "job1");
    expect(result.name).toBe("job1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(JOB);
  });

  test("createOrUpdateJob PUTs and patchJob PATCHes the job body", async () => {
    const { fetch, calls } = mockFetch(() => json(job));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.createOrUpdateJob("rg", "jc", "job1", { properties: { state: "Enabled" } });
    await client.patchJob("rg", "jc", "job1", { properties: { state: "Disabled" } });
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: "Enabled" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { state: "Disabled" } });
  });

  test("deleteJob and runJob resolve void", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.deleteJob("rg", "jc", "job1")).resolves.toBeUndefined();
    await expect(client.runJob("rg", "jc", "job1")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${JOB}/run`);
  });

  test("listJobHistory returns history entries with paging parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ id: `${JOB}/history/1`, properties: { status: "Completed", retryCount: 0 } }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listJobHistory("rg", "jc", "job1", { top: 10 });
    expect(result.value?.[0]?.properties?.status).toBe("Completed");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${JOB}/history`);
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("requires a subscription id", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listJobCollectionsBySubscription()).rejects.toThrow("subscriptionId is required");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listJobCollectionsBySubscription()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listJobs("rg", "jc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.getJob("rg", "jc", "job1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.getJobCollection("rg", "jc")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.getJobCollection("rg", "jc", undefined, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/subid/providers/Microsoft.Scheduler/jobCollections")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, subscriptionId: "subid", headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listJobCollectionsBySubscription()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects dot-segment path components", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.getJobCollection("rg", "..")).rejects.toThrow("Invalid path segment");
    await expect(client.getJob("rg", "jc", "")).rejects.toThrow("Invalid path segment");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_collections_list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [collection] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "job_collections_list_by_subscription");
    if (!tool) {
      throw new Error("job_collections_list_by_subscription tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("jc");
  });

  test("jobs_create_or_update forwards the action body", async () => {
    const { fetch, calls } = mockFetch(() => json(job));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("jobs_create_or_update", {
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job1",
      properties: { action: { type: "Https", request: { uri: "https://example.test", method: "GET" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { action: { type: "Https", request: { uri: "https://example.test", method: "GET" } } },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("jobs_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("jobs_get", {
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("enable, disable and run tools hit their POST endpoints", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const args = { resourceGroupName: "rg", jobCollectionName: "jc" };
    const enabled = await server.callTool("job_collections_enable", args);
    const disabled = await server.callTool("job_collections_disable", args);
    const ran = await server.callTool("jobs_run", { ...args, jobName: "job1" });
    expect(enabled.isError).toBeUndefined();
    expect(disabled.isError).toBeUndefined();
    expect(ran.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${COLLECTION}/enable`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${COLLECTION}/disable`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${JOB}/run`);
  });

  test("history, jobs list and delete tools execute against their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/history") || url.pathname.endsWith("/jobs")
        ? json({ value: [] })
        : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const history = await server.callTool("jobs_list_job_history", {
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job1",
      filter: "status eq 'Completed'",
    });
    const list = await server.callTool("jobs_list", { resourceGroupName: "rg", jobCollectionName: "jc" });
    const deleted = await server.callTool("jobs_delete", {
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      jobName: "job1",
    });
    expect(history.isError).toBeUndefined();
    expect(list.isError).toBeUndefined();
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("status eq 'Completed'");
  });

  test("collection CRUD tools and unknown tool handling", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "DELETE" || url.pathname.endsWith("/enable")
        ? new Response(null, { status: 200 })
        : json(collection)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const got = await server.callTool("job_collections_get", { resourceGroupName: "rg", jobCollectionName: "jc" });
    expect(got.isError).toBeUndefined();
    const patched = await server.callTool("job_collections_patch", {
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      tags: { env: "test" },
    });
    expect(patched.isError).toBeUndefined();
    const put = await server.callTool("job_collections_create_or_update", {
      resourceGroupName: "rg",
      jobCollectionName: "jc",
      location: "West US",
      properties: { sku: { name: "Free" } },
    });
    expect(put.isError).toBeUndefined();
    const deleted = await server.callTool("job_collections_delete", {
      resourceGroupName: "rg",
      jobCollectionName: "jc",
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
