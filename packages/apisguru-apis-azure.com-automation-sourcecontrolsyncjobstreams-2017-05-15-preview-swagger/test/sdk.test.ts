import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SourceControlSyncJobStreamById,
  type SourceControlSyncJobStreamsListBySyncJob,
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

const STREAMS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs/{sourceControlSyncJobId}/streams";
const STREAM_PATH = `${STREAMS_PATH}/{streamId}`;

const JOB = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  automationAccountName: "myAutomationAccount33",
  sourceControlName: "MySourceControl",
  sourceControlSyncJobId: "ce6fe3e3-9db3-4096-a6b4-82bfb4c10a2b",
} as const;

const STREAM_ID = "b86c5c31-e9fd-4734-8764-ddd6c101e706_00636596855139029522_00000000000000000007";

const LIST_RESULT: SourceControlSyncJobStreamsListBySyncJob = {
  value: [
    {
      id: `/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/sourceControls/MySourceControl/sourceControlSyncJobs/ce6fe3e3-9db3-4096-a6b4-82bfb4c10a2b/streams/${STREAM_ID}`,
      properties: {
        sourceControlSyncJobStreamId: STREAM_ID,
        streamType: "Error",
        summary: "ForbiddenError: The server failed to authenticate the request.",
        time: "2017-03-28T23:14:26.903+00:00",
      },
    },
  ],
};

const STREAM_RESULT: SourceControlSyncJobStreamById = {
  id: `/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/sourceControls/MySourceControl/sourceControlSyncJobs/ce6fe3e3-9db3-4096-a6b4-82bfb4c10a2b/streams/${STREAM_ID}`,
  properties: {
    sourceControlSyncJobStreamId: STREAM_ID,
    streamText: "New-AzureAffinityGroup : Cannot validate argument on parameter 'Location'.",
    streamType: "Error",
    summary: "",
    time: "2017-03-28T23:14:26.903+00:00",
    value: { Exception: { Message: "ParameterBindingValidationException" } },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${STREAMS_PATH}`, `GET ${STREAM_PATH}`]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "SourceControlSyncJobStreams_ListBySyncJob",
      "SourceControlSyncJobStreams_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listBySyncJob builds the ARM path and forwards the OData filter", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listBySyncJob({ ...JOB, filter: "streamType eq 'Error'" });
    expect(result).toEqual(LIST_RESULT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/myAutomationAccount33/sourceControls/MySourceControl/sourceControlSyncJobs/ce6fe3e3-9db3-4096-a6b4-82bfb4c10a2b/streams"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(url.searchParams.get("$filter")).toBe("streamType eq 'Error'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("getStream encodes path parameters and returns the stream by id", async () => {
    const { fetch, calls } = mockFetch(() => json(STREAM_RESULT));
    const client = createClient({ fetch });
    const result = await client.getStream({
      ...JOB,
      resourceGroupName: "rg name",
      streamId: STREAM_ID,
      apiVersion: "2017-05-15-preview",
    });
    expect(result.properties?.streamType).toBe("Error");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/streams/${encodeURIComponent(STREAM_ID)}`)).toBe(true);
    expect(url.pathname).toContain("/resourceGroups/rg%20name/");
    expect(url.searchParams.get("api-version")).toBe("2017-05-15-preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(STREAM_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStream({ ...JOB, streamId: STREAM_ID })).resolves.toEqual(STREAM_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySyncJob(JOB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "404", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getStream({ ...JOB, streamId: STREAM_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySyncJob(JOB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() => client.getStream({ ...JOB, subscriptionId: "", streamId: "x" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.getStream({ ...JOB, streamId: "" })).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listBySyncJob(JOB, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${STREAMS_PATH}`, `GET ${STREAM_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      const valid =
        tool.path === STREAM_PATH ? { ...JOB, streamId: STREAM_ID } : { ...JOB };
      expect(tool.inputSchema.safeParse(valid).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...valid, extra: 1 }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "source_control_sync_job_streams_list_by_sync_job");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ ...JOB, filter: "streamType eq 'Error'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("get tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("source_control_sync_job_streams_get", {
      subscriptionId: "s",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("source_control_sync_job_streams_get", {
      ...JOB,
      streamId: STREAM_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools reports both operations", async () => {
    const { fetch, calls } = mockFetch(() => json(STREAM_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    const ok = await server.callTool("source_control_sync_job_streams_get", {
      ...JOB,
      streamId: STREAM_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });
});
