import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const OUTPUTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs";
const OUTPUT_TEMPLATE = `${OUTPUTS_TEMPLATE}/{outputName}`;

const PATHS = {
  outputs:
    "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.StreamAnalytics/streamingjobs/job-1/outputs",
  output:
    "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.StreamAnalytics/streamingjobs/job-1/outputs/out-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${OUTPUTS_TEMPLATE}`,
      `DELETE ${OUTPUT_TEMPLATE}`,
      `GET ${OUTPUT_TEMPLATE}`,
      `PATCH ${OUTPUT_TEMPLATE}`,
      `PUT ${OUTPUT_TEMPLATE}`,
      `POST ${OUTPUT_TEMPLATE}/test`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Outputs_ListByStreamingJob",
      "Outputs_Delete",
      "Outputs_Get",
      "Outputs_Update",
      "Outputs_CreateOrReplace",
      "Outputs_Test",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listOutputs GETs the collection with api-version and $select", async () => {
    const payload = { value: [{ name: "out-1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOutputs({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      jobName: "job-1",
      select: "*",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PATHS.outputs);
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(url.searchParams.get("$select")).toBe("*");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOutput forwards the bearer token and decodes the output", async () => {
    const output = { name: "out-1", properties: { etag: "abc" } };
    const { fetch, calls } = mockFetch(() => json(output));
    const client = createClient({ fetch, getAccessToken: () => "token-123" });
    const result = await client.getOutput({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      jobName: "job-1",
      outputName: "out-1",
    });
    expect(result).toEqual(output);
    expect(calls[0]?.url).toContain(PATHS.output);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("deleteOutput resolves without a body for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteOutput({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        jobName: "job-1",
        outputName: "out-1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain(PATHS.output);
  });

  test("updateOutput PATCHes JSON with the If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "out-1" }));
    const client = new OrchidClient({ fetch });
    await client.updateOutput({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      jobName: "job-1",
      outputName: "out-1",
      output: { properties: { serialization: { type: "Csv" } } },
      ifMatch: "etag-1",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { serialization: { type: "Csv" } },
    });
  });

  test("createOrReplaceOutput PUTs the definition with If-None-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "out-1" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrReplaceOutput({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      jobName: "job-1",
      outputName: "out-1",
      output: { properties: { datasource: { type: "Microsoft.Storage/Blob" } } },
      ifNoneMatch: "*",
    });
    expect(result).toEqual({ name: "out-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("testOutput POSTs to the /test action and returns the status", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "TestSucceeded" }));
    const client = new OrchidClient({ fetch });
    const result = await client.testOutput({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      jobName: "job-1",
      outputName: "out-1",
      output: { properties: {} },
    });
    expect(result).toEqual({ status: "TestSucceeded" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PATHS.output}/test`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listOutputs({ subscriptionId: "sub-1", resourceGroupName: "rg-1", jobName: "job-1" })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getOutput({ subscriptionId: "s", resourceGroupName: "r", jobName: "j", outputName: "o" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listOutputs({ subscriptionId: "sub-1", resourceGroupName: "rg-1", jobName: "job-1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getOutput({ subscriptionId: "s", resourceGroupName: "r", jobName: "j", outputName: "o" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/outputs")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => httpClient.buildUrl("/x/{id}", { id: "../escape" })).toThrow("Unsafe path parameter");
    expect(() => httpClient.buildUrl("/x/{id}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${OUTPUTS_TEMPLATE}`,
      `DELETE ${OUTPUT_TEMPLATE}`,
      `GET ${OUTPUT_TEMPLATE}`,
      `PATCH ${OUTPUT_TEMPLATE}`,
      `PUT ${OUTPUT_TEMPLATE}`,
      `POST ${OUTPUT_TEMPLATE}/test`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("outputs_list_by_streaming_job handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "out-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "outputs_list_by_streaming_job");
    if (!tool) {
      throw new Error("outputs_list_by_streaming_job tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      jobName: "job-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"out-1\"}]}");
  });

  test("outputs_test handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("outputs_test", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("outputs_test", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      jobName: "job-1",
      outputName: "out-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result while all tools stay listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
