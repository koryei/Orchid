import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DscCompilationJobClient,
  SDK_ENDPOINTS,
  createClient,
  type DscCompilationJob,
  type DscCompilationJobCreateParameters,
  type DscCompilationJobListResult,
  type FetchLike,
  type JobStream,
  type JobStreamListResult,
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
const RESOURCE_GROUP = "rg";
const ACCOUNT = "myAutomationAccount33";
const JOB_ID = "836d4e06-2d88-46b4-8500-7febd4906838";
const STREAM_ID = `${JOB_ID}_00636481062421684835_00000000000000000008`;
const ACCOUNT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}`;
const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${ACCOUNT_TEMPLATE}/compilationjobs`,
      `GET ${ACCOUNT_TEMPLATE}/compilationjobs/{compilationJobName}`,
      `PUT ${ACCOUNT_TEMPLATE}/compilationjobs/{compilationJobName}`,
      `GET ${ACCOUNT_TEMPLATE}/compilationjobs/{jobId}/streams`,
      `GET ${ACCOUNT_TEMPLATE}/compilationjobs/{jobId}/streams/{jobStreamId}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DscCompilationJobClient", () => {
  test("listCompilationJobs targets the management host with api-version and decodes JSON", async () => {
    const payload: DscCompilationJobListResult = {
      value: [{ name: "CompilationConfiguration1", properties: { status: "Suspended" } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DscCompilationJobClient({ fetch, token: "secret-token" });
    const result = await client.listCompilationJobs(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${ACCOUNT_PATH}/compilationjobs`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-15");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listCompilationJobs forwards $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listCompilationJobs(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, { filter: "properties/status eq 'New'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("properties/status eq 'New'");
    expect(url.searchParams.get("api-version")).toBe("2018-01-15");
  });

  test("getCompilationJob encodes path parameters", async () => {
    const job: DscCompilationJob = {
      id: "job-1",
      name: "TestCompilationJob",
      type: "Microsoft.Automation/AutomationAccounts/compilationjobs",
    };
    const { fetch, calls } = mockFetch(() => json(job));
    const client = new DscCompilationJobClient({ fetch });
    const result = await client.getCompilationJob(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, "TestCompilationJob");
    expect(result).toEqual(job);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/compilationjobs/TestCompilationJob`);
  });

  test("createCompilationJob sends a JSON body on PUT", async () => {
    const body: DscCompilationJobCreateParameters = {
      location: "westus",
      properties: { configuration: { name: "SetupServer" } },
    };
    const created: DscCompilationJob = { name: "TestCompilationJob" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createCompilationJob(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      ACCOUNT,
      "TestCompilationJob",
      body
    );
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listJobStreams and getJobStream hit the stream endpoints", async () => {
    const streams: JobStreamListResult = { value: [{ id: "stream-1", properties: { streamType: "Output" } }] };
    const stream: JobStream = { id: `stream-${STREAM_ID}`, properties: { streamType: "Output", summary: "" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(streams) : json(stream)));
    const client = new DscCompilationJobClient({ fetch });
    await expect(client.listJobStreams(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, JOB_ID)).resolves.toEqual(streams);
    await expect(client.getJobStream(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, JOB_ID, STREAM_ID)).resolves.toEqual(
      stream
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/compilationjobs/${JOB_ID}/streams`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${ACCOUNT_PATH}/compilationjobs/${JOB_ID}/streams/${encodeURIComponent(STREAM_ID)}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new DscCompilationJobClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCompilationJobs(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DscCompilationJobClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listCompilationJobs(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new DscCompilationJobClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getCompilationJob(SUBSCRIPTION, "../secrets", ACCOUNT, "job")).rejects.toThrow(
      "Unsafe path parameter"
    );

    const malformed = new DscCompilationJobClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listCompilationJobs(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new DscCompilationJobClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("dsc_compilation_job_get handler executes the SDK call", async () => {
    const job: DscCompilationJob = { name: "TestCompilationJob", properties: { status: "New" } };
    const { fetch } = mockFetch(() => json(job));
    const tools = createMcpTools(new DscCompilationJobClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dsc_compilation_job_get");
    if (!tool) {
      throw new Error("dsc_compilation_job_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      compilationJobName: "TestCompilationJob",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(job));
  });

  test("dsc_compilation_job_create validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DscCompilationJobClient({ fetch }));
    const invalid = await server.callTool("dsc_compilation_job_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      compilationJobName: "job",
      body: { properties: {} },
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("dsc_compilation_job_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      compilationJobName: "job",
      body: { properties: { configuration: { name: "SetupServer" } } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("stream tools call the stream endpoints and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : json({ id: "stream" })
    );
    const server = createMcpServer(new DscCompilationJobClient({ fetch }));
    const listed = await server.callTool("dsc_compilation_job_stream_list_by_job", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      jobId: JOB_ID,
    });
    expect(listed.isError).toBeUndefined();
    const single = await server.callTool("dsc_compilation_job_get_stream", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      jobId: JOB_ID,
      jobStreamId: STREAM_ID,
    });
    expect(single.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/compilationjobs/${JOB_ID}/streams`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${ACCOUNT_PATH}/compilationjobs/${JOB_ID}/streams/${encodeURIComponent(STREAM_ID)}`
    );

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
