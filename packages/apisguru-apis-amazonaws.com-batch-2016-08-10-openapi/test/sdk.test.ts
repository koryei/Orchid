import { describe, expect, test } from "bun:test";
import { BatchApiError, BatchClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, getTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(
  responder: (call: RecordedCall) => Response
): { fetchImpl: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: (init?.method ?? "GET").toUpperCase(),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  }) as typeof globalThis.fetch;
  return { fetchImpl, calls };
}

function makeClient(responder: (call: RecordedCall) => Response): {
  client: BatchClient;
  calls: RecordedCall[];
} {
  const { fetchImpl, calls } = mockFetch(responder);
  const client = new BatchClient({ fetch: fetchImpl, maxRetries: 0 });
  return { client, calls };
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS lists every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(24);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /v1/tags/{resourceArn}");
    expect(keys).toContain("POST /v1/tags/{resourceArn}");
    expect(keys).toContain("DELETE /v1/tags/{resourceArn}#tagKeys");
    expect(keys).toContain("POST /v1/submitjob");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolNames = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(toolNames.has(tool.name)).toBe(false);
      toolNames.add(tool.name);
    }
  });
});

describe("SDK methods", () => {
  test("submitJob posts the JSON body to /v1/submitjob", async () => {
    const { client, calls } = makeClient(() => jsonResponse({ jobId: "j-1", jobName: "demo" }));
    const result = await client.submitJob({
      jobName: "demo",
      jobQueue: "q",
      jobDefinition: "d:1",
    });
    expect(result).toEqual({ jobId: "j-1", jobName: "demo" });
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://batch.us-east-1.amazonaws.com/v1/submitjob");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      jobName: "demo",
      jobQueue: "q",
      jobDefinition: "d:1",
    });
  });

  test("listTagsForResource issues a GET with the encoded ARN in the path", async () => {
    const arn = "arn:aws:batch:us-east-1:123456789012:job-queue/q";
    const { client, calls } = makeClient(() => jsonResponse({ tags: { team: "core" } }));
    const result = await client.listTagsForResource(arn);
    expect(result).toEqual({ tags: { team: "core" } });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toContain(encodeURIComponent(arn));
    expect(calls[0]?.body).toBeUndefined();
  });

  test("untagResource sends tagKeys as repeated query parameters on DELETE", async () => {
    const { client, calls } = makeClient(() => jsonResponse({}));
    await client.untagResource("arn:aws:batch:us-east-1:1:job-queue/q", ["a", "b"]);
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("describeJobQueues forwards pagination to the query string", async () => {
    const { client, calls } = makeClient(() => jsonResponse({ jobQueues: [] }));
    await client.describeJobQueues({ maxResults: 5, nextToken: "tok" });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok");
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetchImpl } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? jsonResponse({ message: "slow down" }, 503, { "Retry-After": "0" })
        : jsonResponse({ ok: true });
    });
    const client = new BatchClient({ fetch: fetchImpl, maxRetries: 1 });
    const result = await client.describeJobs({ jobs: ["j-1"] });
    expect(result).toEqual({ ok: true });
    expect(attempt).toBe(2);
  });

  test("throws BatchApiError with status and body on a client error", async () => {
    const { client } = makeClient(() => jsonResponse({ message: "bad" }, 400));
    let caught: unknown;
    try {
      await client.cancelJob({ jobId: "j", reason: "r" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(BatchApiError);
    const apiError = caught as BatchApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toEqual({ message: "bad" });
  });

  test("rejects path traversal in path parameters", async () => {
    const { client } = makeClient(() => jsonResponse({}));
    expect(() => client.buildUrl("/v1/tags/{resourceArn}", { resourceArn: "../etc/passwd" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => client.buildUrl("/v1/tags/{resourceArn}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("rejects a base URL with a non-HTTP protocol", () => {
    const unsafe = new BatchClient({ baseUrl: "file:///etc/passwd" });
    expect(() => unsafe.buildUrl("/v1/listjobs")).toThrow(/Unsupported protocol/);
    const safe = new BatchClient();
    expect(safe.buildUrl("/v1/listjobs")).toBe("https://batch.us-east-1.amazonaws.com/v1/listjobs");
  });
});

describe("MCP tool handlers", () => {
  test("batch_submit_job validates input and calls the SDK", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ jobId: "j-9" }));
    const tools = createMcpServer({ fetch: fetchImpl, maxRetries: 0 });
    const tool = tools.find((t) => t.name === "batch_submit_job");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      jobName: "demo",
      jobQueue: "q",
      jobDefinition: "d",
    });
    expect(result).toEqual({ jobId: "j-9" });
    expect(calls[0]?.url).toBe("https://batch.us-east-1.amazonaws.com/v1/submitjob");
  });

  test("batch_submit_job rejects input missing required fields", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({}));
    const tools = createMcpServer({ fetch: fetchImpl });
    const tool = tools.find((t) => t.name === "batch_submit_job");
    await expect(tool?.handler({ jobName: "demo" })).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("batch_untag_resource passes ARN and tag keys through", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({}));
    const tools = createMcpServer({ fetch: fetchImpl, maxRetries: 0 });
    const tool = tools.find((t) => t.name === "batch_untag_resource");
    await tool?.handler({ resourceArn: "arn:aws:batch:us-east-1:1:job-queue/q", tagKeys: ["env"] });
    const url = new URL(String(calls[0]?.url));
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env"]);
  });

  test("built-in MCP_TOOLS exposes the documented tool names", () => {
    expect(getTool("batch_cancel_job")?.path).toBe("/v1/canceljob");
    expect(getTool("batch_list_tags_for_resource")?.method).toBe("GET");
    expect(getTool("does_not_exist")).toBeUndefined();
  });
});
