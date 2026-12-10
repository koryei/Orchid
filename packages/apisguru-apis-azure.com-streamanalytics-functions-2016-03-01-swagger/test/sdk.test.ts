import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StreamAnalyticsFunctionsClient,
  createClient,
  type FetchLike,
  type Function,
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
const RESOURCE_GROUP = "rg1";
const JOB = "job1";
const FUNCTION = "function588";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const base = `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions`;
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${base}`,
      `DELETE ${base}/{functionName}`,
      `GET ${base}/{functionName}`,
      `PATCH ${base}/{functionName}`,
      `PUT ${base}/{functionName}`,
      `POST ${base}/{functionName}/RetrieveDefaultDefinition`,
      `POST ${base}/{functionName}/test`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("StreamAnalyticsFunctionsClient", () => {
  test("listByStreamingJob targets the management host with api-version and $select", async () => {
    const payload = { value: [{ name: FUNCTION }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new StreamAnalyticsFunctionsClient({ fetch, token: "secret-token" });
    const result = await client.listByStreamingJob(SUBSCRIPTION, RESOURCE_GROUP, JOB, { select: "*" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.StreamAnalytics/streamingjobs/${JOB}/functions`
    );
    expect(url.searchParams.get("$select")).toBe("*");
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get encodes path parameters and decodes the function payload", async () => {
    const fn: Function = { name: FUNCTION, type: "Microsoft.StreamAnalytics/streamingjobs/functions" };
    const { fetch, calls } = mockFetch(() => json(fn));
    const client = createClient({ fetch });
    await expect(client.get(SUBSCRIPTION, RESOURCE_GROUP, JOB, FUNCTION)).resolves.toEqual(fn);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/functions/${FUNCTION}`)).toBe(true);
  });

  test("createOrReplace sends JSON body plus If-Match and If-None-Match headers", async () => {
    const body: Function = { name: FUNCTION, properties: { type: "Scalar" } };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = createClient({ fetch });
    const result = await client.createOrReplace(SUBSCRIPTION, RESOURCE_GROUP, JOB, FUNCTION, body, {
      ifMatch: "etag-1",
      ifNoneMatch: "*",
    });
    expect(result).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("update uses PATCH and delete resolves on 204", async () => {
    const patched: Function = { name: FUNCTION, properties: { etag: "etag-2" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(patched) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.update(SUBSCRIPTION, RESOURCE_GROUP, JOB, FUNCTION, patched, { ifMatch: "etag-1" })
    ).resolves.toEqual(patched);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, JOB, FUNCTION)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retrieveDefaultDefinition and test hit their dedicated sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: FUNCTION, properties: { type: "Scalar" } })
        : json({ status: "TestSucceeded" })
    );
    const client = createClient({ fetch });
    const retrieved = await client.retrieveDefaultDefinition(SUBSCRIPTION, RESOURCE_GROUP, JOB, FUNCTION, {
      bindingType: "Microsoft.StreamAnalytics/JavascriptUdf",
    });
    expect(retrieved.name).toBe(FUNCTION);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/functions/${FUNCTION}/RetrieveDefaultDefinition`)).toBe(
      true
    );

    const tested = await client.test(SUBSCRIPTION, RESOURCE_GROUP, JOB, FUNCTION, undefined);
    expect(tested).toEqual({ status: "TestSucceeded" });
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/functions/${FUNCTION}/test`)).toBe(true);
  });

  test("test resolves null when the operation is accepted asynchronously", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(client.test(SUBSCRIPTION, RESOURCE_GROUP, JOB, FUNCTION, { name: FUNCTION })).resolves.toBeNull();
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new StreamAnalyticsFunctionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByStreamingJob(SUBSCRIPTION, RESOURCE_GROUP, JOB)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new StreamAnalyticsFunctionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listByStreamingJob(SUBSCRIPTION, RESOURCE_GROUP, JOB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, JOB, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listByStreamingJob(SUBSCRIPTION, RESOURCE_GROUP, JOB)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/functions")).toThrow(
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

  test("functions_list_by_streaming_job handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: FUNCTION }] }));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "functions_list_by_streaming_job");
    if (!tool) {
      throw new Error("functions_list_by_streaming_job tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${FUNCTION}"}]}`);
  });

  test("functions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(createClient({ fetch }));
    const invalid = await server.callTool("functions_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB,
      functionName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("functions_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB,
      functionName: FUNCTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("functions_create_or_replace forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: FUNCTION }));
    const server = createMcpServer(createClient({ fetch }));
    const result = await server.callTool("functions_create_or_replace", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB,
      functionName: FUNCTION,
      body: { name: FUNCTION },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: FUNCTION });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
