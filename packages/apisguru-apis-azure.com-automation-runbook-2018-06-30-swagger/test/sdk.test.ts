import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JobStream,
  type Runbook,
  type RunbookListResult,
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

const SCOPE = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  automationAccountName: "ContoseAutomationAccount",
  runbookName: "Get-AzureVMTutorial",
};

const RUNBOOK: Runbook = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/ContoseAutomationAccount/runbooks/Get-AzureVMTutorial",
  location: "East US 2",
  name: "Get-AzureVMTutorial",
  properties: {
    creationTime: "2017-03-28T21:32:23.75+00:00",
    logProgress: true,
    logVerbose: false,
    provisioningState: "Succeeded",
    runbookType: "PowerShellWorkflow",
    state: "Published",
  },
  type: "Microsoft.Automation/AutomationAccounts/Runbooks",
};

const RUNBOOK_LIST: RunbookListResult = { value: [RUNBOOK] };

const JOB_STREAM: JobStream = {
  id: "/subscriptions/sub/runbooks/foo/draft/testJob/streams/stream-1",
  properties: { jobStreamId: "stream-1", streamType: "Output", time: "2018-02-07T02:48:11.0693884+00:00" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(18);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/runbooks"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/runbooks/{runbookName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/runbooks/{runbookName}/publish"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("runbookListByAutomationAccount interpolates the account path", async () => {
    const { fetch, calls } = mockFetch(() => json(RUNBOOK_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.runbookListByAutomationAccount({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      automationAccountName: "my account",
    });
    expect(result).toEqual(RUNBOOK_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Automation/automationAccounts/my%20account/runbooks"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-30");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("runbookGet sends the bearer token and returns the runbook", async () => {
    const { fetch, calls } = mockFetch(() => json(RUNBOOK));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.runbookGet(SCOPE);
    expect(result).toEqual(RUNBOOK);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/runbooks/Get-AzureVMTutorial")).toBe(true);
  });

  test("runbookCreateOrUpdate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(RUNBOOK, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.runbookCreateOrUpdate({
      ...SCOPE,
      body: {
        location: "East US 2",
        properties: { runbookType: "PowerShellWorkflow", logProgress: true },
      },
    });
    expect(result.name).toBe("Get-AzureVMTutorial");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US 2",
      properties: { runbookType: "PowerShellWorkflow", logProgress: true },
    });
  });

  test("runbookUpdate issues PATCH and runbookDelete tolerates an empty 200", async () => {
    const patch = mockFetch(() => json(RUNBOOK));
    const patchClient = new OrchidClient({ fetch: patch.fetch });
    await patchClient.runbookUpdate({ ...SCOPE, body: { properties: { logVerbose: true } } });
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 200 }));
    const delClient = new OrchidClient({ fetch: del.fetch });
    const deleted = await delClient.runbookDelete(SCOPE);
    expect(deleted).toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("runbookGetContent returns raw text content", async () => {
    const { fetch } = mockFetch(() => new Response("workflow Get-AzureVMTutorial {}", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.runbookGetContent(SCOPE)).resolves.toBe("workflow Get-AzureVMTutorial {}");
  });

  test("runbookDraftReplaceContent sends the powershell body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.runbookDraftReplaceContent({ ...SCOPE, content: "write-output 1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/powershell");
    expect(calls[0]?.body).toBe("write-output 1");
  });

  test("testJobStreamsListByTestJob forwards the $filter query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [JOB_STREAM] }));
    const client = new OrchidClient({ fetch });
    const result = await client.testJobStreamsListByTestJob({ ...SCOPE, filter: "output" });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("output");
  });

  test("testJobStreamsGet encodes the stream id", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_STREAM));
    const client = new OrchidClient({ fetch });
    await client.testJobStreamsGet({ ...SCOPE, jobStreamId: "a b/c" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/streams/a%20b%2Fc")).toBe(true);
  });

  test("lifecycle post operations hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.testJobResume(SCOPE);
    await client.testJobStop(SCOPE);
    await client.testJobSuspend(SCOPE);
    await client.runbookPublish(SCOPE);
    await client.runbookDraftUndoEdit(SCOPE);
    const expected = ["/resume", "/stop", "/suspend", "/publish", "/undoEdit"];
    const suffixes = calls.map((call) => {
      const pathname = new URL(call.url).pathname;
      const match = expected.find((suffix) => pathname.endsWith(suffix));
      return match ?? pathname;
    });
    expect(suffixes).toEqual(expected);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RUNBOOK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.runbookGet(SCOPE)).resolves.toEqual(RUNBOOK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.runbookGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.runbookGet(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.runbookGet(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/runbooks")).toThrow("Unsupported protocol");
    expect(() => client.runbookGet({ ...SCOPE, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(RUNBOOK));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.runbookGet(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.runbookGet(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/runbooks/{runbookName}/draft/testJob/streams/{jobStreamId}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("runbook_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(RUNBOOK));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "runbook_get");
    if (!tool) {
      throw new Error("runbook_get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RUNBOOK));
  });

  test("runbook_publish validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("runbook_publish", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("runbook_publish", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("runbook_list_by_automation_account returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RUNBOOK_LIST)).fetch }));
    const ok = await server.callTool("runbook_list_by_automation_account", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      automationAccountName: "ContoseAutomationAccount",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RUNBOOK_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });

  test("runbook_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "runbook_delete");
    if (!tool) {
      throw new Error("runbook_delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("runbook_create_or_update handler forwards the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(RUNBOOK, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("runbook_create_or_update", {
      ...SCOPE,
      body: { properties: { runbookType: "PowerShell", logProgress: false } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { runbookType: "PowerShell", logProgress: false },
    });
  });
});
