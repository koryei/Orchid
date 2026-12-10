import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AutomationJobClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Job,
  type JobListResult,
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

const ACCOUNT = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  automationAccountName: "ContoseAutomationAccount",
};

const JOB_ID = "45203a94-a8cb-47c3-8ce4-4dcc3a5f7d23";
const ACCOUNT_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/ContoseAutomationAccount";
const JOBS_PATH = `${ACCOUNT_PATH}/jobs`;
const JOB_PATH = `${JOBS_PATH}/${JOB_ID}`;

const JOB: Job = {
  id: JOB_PATH,
  properties: { jobId: JOB_ID, provisioningState: "Processing", status: "New" },
};

const JOB_LIST: JobListResult = { value: [JOB] };

const STREAM: JobStream = {
  id: `${JOB_PATH}/streams/1`,
  properties: { jobStreamId: "1", streamType: "Output" },
};

const STREAM_LIST: JobStreamListResult = { value: [STREAM] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/output",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/resume",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/runbookContent",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/stop",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/streams",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/streams/{jobStreamId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/suspend",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("AutomationJobClient", () => {
  test("jobListByAutomationAccount sends GET with $filter and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_LIST));
    const client = new AutomationJobClient({ fetch });
    const result = await client.jobListByAutomationAccount({ ...ACCOUNT, filter: "status eq 'New'" });
    expect(result).toEqual(JOB_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(JOBS_PATH);
    expect(url.searchParams.get("$filter")).toBe("status eq 'New'");
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("jobGet returns the job and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new AutomationJobClient({ fetch, accessToken: "token-value" });
    const result = await client.jobGet({ ...ACCOUNT, jobId: JOB_ID });
    expect(result).toEqual(JOB);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(JOB_PATH);
  });

  test("jobCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB, 201));
    const client = new AutomationJobClient({ fetch });
    const body = {
      properties: { runbook: { name: "TestRunbook" }, parameters: { tag01: "value01" } },
    };
    const result = await client.jobCreate({ ...ACCOUNT, jobId: JOB_ID, body });
    expect(result).toEqual(JOB);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("jobGetOutput and jobGetRunbookContent return text payloads", async () => {
    const { fetch, calls } = mockFetch(() => json("job output text"));
    const client = new AutomationJobClient({ fetch });
    const output = await client.jobGetOutput({ ...ACCOUNT, jobId: JOB_ID });
    const content = await client.jobGetRunbookContent({ ...ACCOUNT, jobId: JOB_ID });
    expect(output).toBe("job output text");
    expect(content).toBe("job output text");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${JOB_PATH}/output`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${JOB_PATH}/runbookContent`);
  });

  test("jobResume, jobStop and jobSuspend post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new AutomationJobClient({ fetch });
    await client.jobResume({ ...ACCOUNT, jobId: JOB_ID });
    await client.jobStop({ ...ACCOUNT, jobId: JOB_ID });
    await client.jobSuspend({ ...ACCOUNT, jobId: JOB_ID });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${JOB_PATH}/resume`,
      `${JOB_PATH}/stop`,
      `${JOB_PATH}/suspend`,
    ]);
  });

  test("jobStreamListByJob and jobStreamGet read the stream endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? STREAM_LIST : STREAM));
    const client = createClient({ fetch });
    const list = await client.jobStreamListByJob({ ...ACCOUNT, jobId: JOB_ID, filter: "type eq 'Output'" });
    const single = await client.jobStreamGet({ ...ACCOUNT, jobId: JOB_ID, jobStreamId: "1" });
    expect(list).toEqual(STREAM_LIST);
    expect(single).toEqual(STREAM);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${JOB_PATH}/streams`);
    expect(url.searchParams.get("$filter")).toBe("type eq 'Output'");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${JOB_PATH}/streams/1`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(JOB)
    );
    const client = new AutomationJobClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.jobGet({ ...ACCOUNT, jobId: JOB_ID })).resolves.toEqual(JOB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new AutomationJobClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.jobGet({ ...ACCOUNT, jobId: JOB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new AutomationJobClient({ fetch, maxRetries: 3 });
    await expect(client.jobGet({ ...ACCOUNT, jobId: JOB_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AutomationJobClient({ fetch, maxRetries: 0 });
    await expect(client.jobGet({ ...ACCOUNT, jobId: JOB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new AutomationJobClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(JOBS_PATH)).toThrow("Unsupported protocol");
    const httpsClient = new AutomationJobClient();
    expect(() => httpsClient.jobGet({ ...ACCOUNT, subscriptionId: "", jobId: JOB_ID })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(JOB));
    const client = new AutomationJobClient({ headers: { "X-Test": "a\r\nb" }, fetch });
    await expect(client.jobGet({ ...ACCOUNT, jobId: JOB_ID })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AutomationJobClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.jobGet({ ...ACCOUNT, jobId: JOB_ID }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/jobs/{jobId}/streams/{jobStreamId}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_list_by_automation_account handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(JOB_LIST));
    const tools = createMcpTools(new AutomationJobClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_list_by_automation_account");
    if (!tool) {
      throw new Error("job_list_by_automation_account tool missing");
    }
    const result = await tool.handler(ACCOUNT);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(JOB_LIST));
  });

  test("job_create handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB, 201));
    const server = createMcpServer(new AutomationJobClient({ fetch }));
    const invalid = await server.callTool("job_create", { ...ACCOUNT, jobId: JOB_ID });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("job_create", {
      ...ACCOUNT,
      jobId: JOB_ID,
      body: { properties: { runbook: { name: "TestRunbook" } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { runbook: { name: "TestRunbook" } } });
  });

  test("job_get handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new AutomationJobClient({ fetch }));
    const failure = await server.callTool("job_get", { ...ACCOUNT, jobId: JOB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("job_stream_get returns serialized data and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(STREAM));
    const server = createMcpServer(new AutomationJobClient({ fetch }));
    const ok = await server.callTool("job_stream_get", { ...ACCOUNT, jobId: JOB_ID, jobStreamId: "1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(STREAM));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("action handlers serialize an empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new AutomationJobClient({ fetch }));
    for (const name of ["job_resume", "job_stop", "job_suspend", "job_get_output"]) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler({ ...ACCOUNT, jobId: JOB_ID });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    }
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "GET"]);
  });
});
