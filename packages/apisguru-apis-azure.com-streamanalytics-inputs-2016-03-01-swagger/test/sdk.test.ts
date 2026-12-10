import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BLOB_INPUT,
  INPUT_LIST,
  INPUT_NAME,
  INPUT_PATH,
  INPUTS_PATH,
  INPUTS_TEMPLATE,
  INPUT_TEMPLATE,
  JOB_NAME,
  RESOURCE_GROUP,
  SUB_ID,
  TEST_STATUS,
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

const INPUT_PARAMS = { resourceGroupName: RESOURCE_GROUP, jobName: JOB_NAME, inputName: INPUT_NAME } as const;
const JOB_PARAMS = { resourceGroupName: RESOURCE_GROUP, jobName: JOB_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${INPUTS_TEMPLATE}`,
      `DELETE ${INPUT_TEMPLATE}`,
      `GET ${INPUT_TEMPLATE}`,
      `PATCH ${INPUT_TEMPLATE}`,
      `PUT ${INPUT_TEMPLATE}`,
      `POST ${INPUT_TEMPLATE}/test`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(6);
  });
});

describe("OrchidClient", () => {
  test("listByStreamingJob hits the inputs collection with api-version, $select and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(INPUT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByStreamingJob(JOB_PARAMS, { select: "*" });
    expect(result).toEqual(INPUT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(INPUTS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(calls[0]?.url.searchParams.get("$select")).toBe("*");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates the resource group, job and input names into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_INPUT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(INPUT_PARAMS);
    expect(result.name).toBe(INPUT_NAME);
    expect(calls[0]?.url.pathname).toBe(INPUT_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-03-01");
  });

  test("createOrReplace sends the PUT body as JSON with the If-Match and If-None-Match headers", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_INPUT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrReplace(INPUT_PARAMS, BLOB_INPUT, {
      ifMatch: "etag-1",
      ifNoneMatch: "*",
    });
    expect(created.id).toBe(INPUT_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BLOB_INPUT);
  });

  test("update uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(BLOB_INPUT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.update(INPUT_PARAMS, { name: INPUT_NAME }, { ifMatch: "etag-2" });
    expect(updated.name).toBe(INPUT_NAME);
    const deleted = await client.delete(INPUT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("test posts to the /test sub-path and reports the resource test status", async () => {
    const { fetch, calls } = mockFetch(() => json(TEST_STATUS));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const status = await client.test(INPUT_PARAMS, BLOB_INPUT);
    expect(status.status).toBe("TestSucceeded");
    expect(calls[0]?.url.pathname).toBe(`${INPUT_PATH}/test`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BLOB_INPUT);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(BLOB_INPUT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(INPUT_PARAMS)).resolves.toEqual(BLOB_INPUT);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for 503 after exhausting retries and does not retry 404", async () => {
    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const retrying = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await retrying.listByStreamingJob(JOB_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);

    const missing = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: missing.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(INPUT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByStreamingJob(JOB_PARAMS)).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/inputs")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByStreamingJob(JOB_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_INPUT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(INPUT_PARAMS);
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

  test("inputs_list_by_streaming_job handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(INPUT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "inputs_list_by_streaming_job");
    if (!tool) {
      throw new Error("inputs_list_by_streaming_job tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(INPUT_LIST));
  });

  test("inputs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("inputs_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("inputs_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
      inputName: INPUT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("inputs_create_or_replace, inputs_update and inputs_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(BLOB_INPUT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
      inputName: INPUT_NAME,
    };
    const created = await server.callTool("inputs_create_or_replace", { ...base, input: BLOB_INPUT });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(INPUT_NAME);
    const updated = await server.callTool("inputs_update", { ...base, input: { name: INPUT_NAME } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("inputs_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("inputs_test dispatches to the test endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(TEST_STATUS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("inputs_test", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      jobName: JOB_NAME,
      inputName: INPUT_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(TEST_STATUS);
    expect(calls[0]?.url.pathname).toBe(`${INPUT_PATH}/test`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
