import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const ACCOUNT = { resourceGroupName: "rg", automationAccountName: "myAutomationAccount33" };
const JOB_ID = "836d4e06-2d88-46b4-8500-7febd4906838";
const STREAM_ID = `${JOB_ID}_00636481062421684835_00000000000000000008`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path.split("/compilationjobs")[1] ?? e.path}`)).toEqual([
      "GET ",
      "GET /{compilationJobId}",
      "PUT /{compilationJobId}",
      "GET /{jobId}/streams/",
      "GET /{jobId}/streams/{jobStreamId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByAutomationAccount builds the account path with api-version and filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "job1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "tok" });
    const result = await client.listByAutomationAccount(ACCOUNT, { filter: "status eq 'Completed'" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/compilationjobs"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$filter")).toBe("status eq 'Completed'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get hits the compilationJobId path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_ID }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    const job = await client.get({ ...ACCOUNT, compilationJobId: JOB_ID });
    expect(job.name).toBe(JOB_ID);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/compilationjobs/${JOB_ID}`)).toBe(true);
  });

  test("create PUTs the request body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_ID }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const body = { properties: { configuration: { name: "SetupServer" } } };
    await client.create({ ...ACCOUNT, compilationJobId: JOB_ID }, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("listStreamsByJob and getStream use the job id paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/streams/")
        ? json({ value: [{ id: STREAM_ID }] })
        : json({ id: STREAM_ID, properties: { streamType: "Output" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const streams = await client.listStreamsByJob({ ...ACCOUNT, jobId: JOB_ID });
    expect(streams.value).toHaveLength(1);
    const stream = await client.getStream({ ...ACCOUNT, jobId: JOB_ID, jobStreamId: STREAM_ID });
    expect(stream.properties?.streamType).toBe("Output");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/compilationjobs/${JOB_ID}/streams/`)).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/compilationjobs/${JOB_ID}/streams/${STREAM_ID}`)).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByAutomationAccount(ACCOUNT)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get({ ...ACCOUNT, compilationJobId: JOB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.get({ ...ACCOUNT, compilationJobId: JOB_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listByAutomationAccount(ACCOUNT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and missing subscription ids", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.get({ ...ACCOUNT, subscriptionId: "sub", compilationJobId: "../../x" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.get({ ...ACCOUNT, compilationJobId: JOB_ID })).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "DscCompilationJob_ListByAutomationAccount",
      "DscCompilationJob_Get",
      "DscCompilationJob_Create",
      "DscCompilationJobStream_ListByJob",
      "DscCompilationJob_GetStream",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and serializes the result", async () => {
    const { fetch } = mockFetch(() => json({ name: JOB_ID, properties: { status: "New" } }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "dsc_compilation_job_get");
    if (!tool) {
      throw new Error("dsc_compilation_job_get tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT, compilationJobId: JOB_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: JOB_ID, properties: { status: "New" } });
  });

  test("create handler builds a default body from configurationName", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_ID }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("dsc_compilation_job_create", {
      ...ACCOUNT,
      compilationJobId: JOB_ID,
      configurationName: "SetupServer",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("dsc_compilation_job_get", { ...ACCOUNT, compilationJobId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dsc_compilation_job_stream_list_by_job", { ...ACCOUNT, jobId: JOB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and every tool is listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
