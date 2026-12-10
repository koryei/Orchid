import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RunbookClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RunbookCreateOrUpdateParameters,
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

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const ACCOUNT = "ContoseAutomationAccount";
const RUNBOOK = "Get-AzureVMTutorial";
const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const RUNBOOK_TEMPLATE = `${ACCOUNT_TEMPLATE}/runbooks/{runbookName}`;
const ACCOUNT_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}`;
const RUNBOOK_PATH = `${ACCOUNT_PATH}/runbooks/${RUNBOOK}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain(`GET ${ACCOUNT_TEMPLATE}/runbooks`);
    expect(keys).toContain(`POST ${RUNBOOK_TEMPLATE}/draft/publish`);
    expect(keys).toContain(`POST ${RUNBOOK_TEMPLATE}/draft/undoEdit`);
    expect(keys).toContain(`GET ${RUNBOOK_TEMPLATE}/draft/testJob/streams/{jobStreamId}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RunbookClient", () => {
  test("listRunbooks targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: RUNBOOK, type: "Microsoft.Automation/AutomationAccounts/Runbooks" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RunbookClient({ fetch, token: "secret-token" });
    const result = await client.listRunbooks(SUB, RG, ACCOUNT);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${ACCOUNT_PATH}/runbooks`);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getRunbook and createOrUpdateRunbook send JSON bodies and follow the runbook path", async () => {
    const runbook = { name: RUNBOOK, properties: { runbookType: "PowerShellWorkflow" } };
    const { fetch, calls } = mockFetch(() => json(runbook));
    const client = createClient({ fetch });
    const body: RunbookCreateOrUpdateParameters = {
      location: "East US 2",
      properties: { runbookType: "PowerShellWorkflow", logProgress: true },
    };
    const fetched = await client.getRunbook(SUB, RG, ACCOUNT, RUNBOOK);
    expect(fetched).toEqual(runbook);
    const created = await client.createOrUpdateRunbook(SUB, RG, ACCOUNT, RUNBOOK, body);
    expect(created).toEqual(runbook);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(RUNBOOK_PATH);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("getRunbookContent returns raw text/powershell content", async () => {
    const script = "workflow Get-AzureVMTutorial { Write-Output 'hi' }";
    const { fetch, calls } = mockFetch(
      () => new Response(script, { status: 200, headers: { "Content-Type": "text/powershell" } })
    );
    const client = new RunbookClient({ fetch });
    await expect(client.getRunbookContent(SUB, RG, ACCOUNT, RUNBOOK)).resolves.toBe(script);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RUNBOOK_PATH}/content`);
  });

  test("replaceRunbookDraftContent PUTs text/powershell and publish resolves on 202", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("", { status: 200 }) : new Response(null, { status: 202 })
    );
    const client = createClient({ fetch });
    await client.replaceRunbookDraftContent(SUB, RG, ACCOUNT, RUNBOOK, "# draft");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/powershell");
    expect(calls[0]?.body).toBe("# draft");
    await expect(client.publishRunbookDraft(SUB, RG, ACCOUNT, RUNBOOK)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${RUNBOOK_PATH}/draft/publish`);
  });

  test("test job lifecycle calls hit the draft/testJob routes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ status: "Completed" }) : new Response("", { status: 200 })
    );
    const client = new RunbookClient({ fetch });
    const job = await client.getTestJob(SUB, RG, ACCOUNT, RUNBOOK);
    expect(job).toEqual({ status: "Completed" });
    await client.resumeTestJob(SUB, RG, ACCOUNT, RUNBOOK);
    await client.stopTestJob(SUB, RG, ACCOUNT, RUNBOOK);
    await client.suspendTestJob(SUB, RG, ACCOUNT, RUNBOOK);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${RUNBOOK_PATH}/draft/testJob`,
      `POST ${RUNBOOK_PATH}/draft/testJob/resume`,
      `POST ${RUNBOOK_PATH}/draft/testJob/stop`,
      `POST ${RUNBOOK_PATH}/draft/testJob/suspend`,
    ]);
  });

  test("listTestJobStreams forwards $filter and getTestJobStream encodes the stream id", async () => {
    const streamId = "851b2101-686f-40e2-8a4b-5b8df08afbd1_00636535684910693884_00000000000000000001";
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : json({ properties: { streamType: "Output" } })
    );
    const client = createClient({ fetch });
    await client.listTestJobStreams(SUB, RG, ACCOUNT, RUNBOOK, "streamType eq 'Output'");
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe(`${RUNBOOK_PATH}/draft/testJob/streams`);
    expect(listUrl.searchParams.get("$filter")).toBe("streamType eq 'Output'");
    const stream = await client.getTestJobStream(SUB, RG, ACCOUNT, RUNBOOK, streamId);
    expect(stream).toEqual({ properties: { streamType: "Output" } });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${RUNBOOK_PATH}/draft/testJob/streams/${encodeURIComponent(streamId)}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: RUNBOOK }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new RunbookClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRunbooks(SUB, RG, ACCOUNT)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new RunbookClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listRunbooks(SUB, RG, ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new RunbookClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getRunbook(SUB, RG, ACCOUNT, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new RunbookClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listRunbooks(SUB, RG, ACCOUNT)).rejects.toThrow("Malformed JSON response");

    expect(() => new RunbookClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("runbook_list tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: RUNBOOK }] }));
    const tools = createMcpTools(new RunbookClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "runbook_list_by_automation_account");
    if (!tool) {
      throw new Error("runbook_list_by_automation_account tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, automationAccountName: ACCOUNT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${RUNBOOK}"}]}`);
  });

  test("runbook_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RunbookClient({ fetch }));
    const invalid = await server.callTool("runbook_get", { subscriptionId: "", resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("runbook_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      automationAccountName: ACCOUNT,
      runbookName: RUNBOOK,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("runbook_draft_replace_content forwards the raw body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new RunbookClient({ fetch }));
    const result = await server.callTool("runbook_draft_replace_content", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      automationAccountName: ACCOUNT,
      runbookName: RUNBOOK,
      runbookContent: "# content",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe("# content");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
