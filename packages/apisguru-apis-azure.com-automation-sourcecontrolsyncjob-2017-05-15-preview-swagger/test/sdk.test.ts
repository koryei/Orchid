import { describe, expect, test } from "bun:test";
import {
  SourceControlSyncJobClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SourceControlSyncJob,
  type SourceControlSyncJobById,
  type SourceControlSyncJobCreateParameters,
  type SourceControlSyncJobListResult,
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
const AUTOMATION_ACCOUNT = "myAutomationAccount33";
const SOURCE_CONTROL = "MySourceControl";
const JOB_ID = "ce6fe3e3-9db3-4096-a6b4-82bfb4c10a9a";

const JOBS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs";

const JOBS_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${AUTOMATION_ACCOUNT}/sourceControls/${SOURCE_CONTROL}/sourceControlSyncJobs`;

const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  automationAccountName: AUTOMATION_ACCOUNT,
  sourceControlName: SOURCE_CONTROL,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${JOBS_TEMPLATE}`,
      `GET ${JOBS_TEMPLATE}/{sourceControlSyncJobId}`,
      `PUT ${JOBS_TEMPLATE}/{sourceControlSyncJobId}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SourceControlSyncJobClient", () => {
  test("listSyncJobs targets the management host with api-version and decodes JSON", async () => {
    const payload: SourceControlSyncJobListResult = {
      value: [{ id: "job-1", name: "job-1", properties: { provisioningState: "Completed" } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SourceControlSyncJobClient({ fetch, token: "secret-token" });
    const result = await client.listSyncJobs(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(JOBS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listSyncJobs forwards $filter when supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listSyncJobs({ ...SCOPE, filter: "properties/provisioningState eq 'Completed'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("properties/provisioningState eq 'Completed'");
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
  });

  test("getSyncJob appends the job id to the collection path", async () => {
    const job: SourceControlSyncJobById = {
      id: "job-1",
      properties: { sourceControlSyncJobId: JOB_ID, syncType: "PartialSync" },
    };
    const { fetch, calls } = mockFetch(() => json(job));
    const client = new SourceControlSyncJobClient({ fetch });
    const result = await client.getSyncJob({ ...SCOPE, sourceControlSyncJobId: JOB_ID });
    expect(result).toEqual(job);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(`${JOBS_PATH}/${JOB_ID}`);
  });

  test("createSyncJob sends a JSON body and returns the created job", async () => {
    const body: SourceControlSyncJobCreateParameters = { properties: { commitId: "9de6a1a" } };
    const created: SourceControlSyncJob = { id: "job-1", properties: { provisioningState: "Running" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createSyncJob({ ...SCOPE, sourceControlSyncJobId: JOB_ID }, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const listResult: SourceControlSyncJobListResult = { value: [{ id: "job-1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(listResult)
    );
    const client = new SourceControlSyncJobClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSyncJobs(SCOPE)).resolves.toEqual(listResult);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SourceControlSyncJobClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSyncJobs(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SourceControlSyncJobClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSyncJob({ ...SCOPE, sourceControlSyncJobId: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SourceControlSyncJobClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listSyncJobs(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new SourceControlSyncJobClient({ baseUrl: "ftp://example.test" }).buildUrl("/jobs")
    ).toThrow("Unsupported protocol");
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

  test("source_control_sync_jobs_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "job-1" }] }));
    const tools = createMcpTools(new SourceControlSyncJobClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "source_control_sync_jobs_list");
    if (!tool) {
      throw new Error("source_control_sync_jobs_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"id\":\"job-1\"}]}");
  });

  test("source_control_sync_jobs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SourceControlSyncJobClient({ fetch }));
    const invalid = await server.callTool("source_control_sync_jobs_get", {
      ...SCOPE,
      sourceControlSyncJobId: "not-a-uuid",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("source_control_sync_jobs_get", {
      ...SCOPE,
      sourceControlSyncJobId: JOB_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("source_control_sync_jobs_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "job-1" }, 201));
    const server = createMcpServer(new SourceControlSyncJobClient({ fetch }));
    const result = await server.callTool("source_control_sync_jobs_create", {
      ...SCOPE,
      sourceControlSyncJobId: JOB_ID,
      body: { properties: { commitId: "" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { commitId: "" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
