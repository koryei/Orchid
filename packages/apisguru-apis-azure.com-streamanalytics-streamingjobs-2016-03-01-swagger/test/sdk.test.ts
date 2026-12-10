import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  JOB,
  JOB_LIST,
  JOB_NAME,
  JOB_PATH,
  JOBS_PATH,
  LOCATION,
  OPERATIONS,
  RESOURCE_GROUP,
  START_PARAMETERS,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const JOB_PARAMS = { resourceGroupName: RESOURCE_GROUP, jobName: JOB_NAME } as const;
const JOB_TEMPLATE = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}";
const JOBS_TEMPLATE = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.StreamAnalytics/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.StreamAnalytics/streamingjobs",
      `GET ${JOBS_TEMPLATE}`,
      `DELETE ${JOB_TEMPLATE}`,
      `GET ${JOB_TEMPLATE}`,
      `PATCH ${JOB_TEMPLATE}`,
      `PUT ${JOB_TEMPLATE}`,
      `POST ${JOB_TEMPLATE}/start`,
      `POST ${JOB_TEMPLATE}/stop`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(9);
  });
});

describe("OrchidClient", () => {
  test("listStreamingJobs hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listStreamingJobs();
    expect(result).toEqual(JOB_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.StreamAnalytics/streamingjobs`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates resource group and job name and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(JOB_PARAMS, { expand: "inputs,outputs" });
    expect(result.name).toBe(JOB_NAME);
    expect(calls[0]?.url.pathname).toBe(JOB_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("inputs,outputs");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrReplace sends the PUT body as JSON with concurrency headers", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrReplace(JOB_PARAMS, JOB, { ifMatch: "etag-1", ifNoneMatch: "*" });
    expect(created.name).toBe(JOB_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(JOB);
  });

  test("update uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(JOB, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.update(JOB_PARAMS, { tags: { a: "b" } });
    expect(updated.name).toBe(JOB_NAME);
    const deleted = await client.deleteJob(JOB_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("start posts parameters to the start sub-path and stop posts to stop", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.start(JOB_PARAMS, START_PARAMETERS);
    await client.stop(JOB_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${JOB_PATH}/start`, `${JOB_PATH}/stop`]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(START_PARAMETERS);
    expect(calls[1]?.body).toBeUndefined();
  });

  test("listOperations and listByResourceGroup return the documented payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/providers") ? json(OPERATIONS) : json(JOB_LIST)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const ops = await client.listOperations();
    expect(ops.value?.[0]?.name).toBe("Microsoft.StreamAnalytics/streamingjobs/Start/action");
    const jobs = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(jobs.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.StreamAnalytics/operations",
      JOBS_PATH,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(JOB)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(JOB_PARAMS)).resolves.toEqual(JOB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listStreamingJobs().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(JOB_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listStreamingJobs()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/streamingjobs")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(JOB));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(client.get(JOB_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listStreamingJobs({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(JOB_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("streaming_jobs_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(JOB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "streaming_jobs_list");
    if (!tool) {
      throw new Error("streaming_jobs_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(JOB_LIST));
  });

  test("streaming_jobs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("streaming_jobs_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      jobName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("streaming_jobs_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(JOB)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, jobName: JOB_NAME };
    const created = await server.callTool("streaming_jobs_create_or_replace", {
      ...base,
      job: { location: LOCATION, properties: { sku: { name: "Standard" } } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(JOB_NAME);
    const updated = await server.callTool("streaming_jobs_update", { ...base, job: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("streaming_jobs_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("start, stop and operations tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/providers") ? json(OPERATIONS) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, jobName: JOB_NAME };
    await server.callTool("streaming_jobs_start", { ...base, parameters: START_PARAMETERS });
    await server.callTool("streaming_jobs_stop", base);
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    expect(JSON.parse(ops.content[0]?.text ?? "{}").value).toHaveLength(2);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${JOB_PATH}/start`,
      `${JOB_PATH}/stop`,
      "/providers/Microsoft.StreamAnalytics/operations",
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
