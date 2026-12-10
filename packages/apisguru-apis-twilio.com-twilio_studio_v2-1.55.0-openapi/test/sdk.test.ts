import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const FLOW_SID = "FW11111111111111111111111111111111";
const EXECUTION_SID = "FN22222222222222222222222222222222";
const STEP_SID = "FT33333333333333333333333333333333";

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

const specOperations: readonly string[] = [
  "GET /v2/Flows",
  "POST /v2/Flows",
  "POST /v2/Flows/Validate",
  "GET /v2/Flows/{FlowSid}/Executions",
  "POST /v2/Flows/{FlowSid}/Executions",
  "GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Context",
  "GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps",
  "GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}",
  "GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context",
  "DELETE /v2/Flows/{FlowSid}/Executions/{Sid}",
  "GET /v2/Flows/{FlowSid}/Executions/{Sid}",
  "POST /v2/Flows/{FlowSid}/Executions/{Sid}",
  "DELETE /v2/Flows/{Sid}",
  "GET /v2/Flows/{Sid}",
  "POST /v2/Flows/{Sid}",
  "GET /v2/Flows/{Sid}/Revisions",
  "GET /v2/Flows/{Sid}/Revisions/{Revision}",
  "GET /v2/Flows/{Sid}/TestUsers",
  "POST /v2/Flows/{Sid}/TestUsers",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([...specOperations]);
    expect(new Set(keys).size).toBe(specOperations.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listFlows targets /v2/Flows and forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ flows: [{ sid: FLOW_SID }], meta: { page: 0 } }));
    const client = new OrchidClient({ fetch });
    const result = await client.listFlows({ PageSize: 20, Page: 1, PageToken: "abc" });
    expect(result.flows?.[0]?.sid).toBe(FLOW_SID);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://studio.twilio.com");
    expect(url.pathname).toBe("/v2/Flows");
    expect(url.searchParams.get("PageSize")).toBe("20");
    expect(url.searchParams.get("Page")).toBe("1");
    expect(url.searchParams.get("PageToken")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createFlow posts a form body and sends basic auth credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: FLOW_SID, status: "published" }, 201));
    const client = createClient({ fetch, accountSid: "AC00000000000000000000000000000000", authToken: "token" });
    const flow = await client.createFlow({
      FriendlyName: "My Flow",
      Status: "published",
      Definition: { initial_state: "Trigger" },
    });
    expect(flow.sid).toBe(FLOW_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Authorization")).toBe(
      `Basic ${btoa("AC00000000000000000000000000000000:token")}`
    );
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("FriendlyName")).toBe("My Flow");
    expect(form.get("Status")).toBe("published");
    expect(JSON.parse(form.get("Definition") ?? "{}")).toEqual({ initial_state: "Trigger" });
  });

  test("path parameters are substituted and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: FLOW_SID }));
    const client = new OrchidClient({ fetch });
    await client.fetchFlowRevision("FW/1", "LatestPublished");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/Flows/FW%2F1/Revisions/LatestPublished");
    expect(() => OrchidClient.path("/v2/Flows/{Sid}", {})).toThrow("Missing path parameter: Sid");
  });

  test("deleteExecution returns void for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteExecution(FLOW_SID, EXECUTION_SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/v2/Flows/${FLOW_SID}/Executions/${EXECUTION_SID}`
    );
  });

  test("updateTestUser repeats array values in the form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: FLOW_SID, test_users: ["alice", "bob"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTestUser(FLOW_SID, { TestUsers: ["alice", "bob"] });
    expect(result.test_users).toEqual(["alice", "bob"]);
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.getAll("TestUsers")).toEqual(["alice", "bob"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ valid: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.updateFlowValidate({ FriendlyName: "F", Status: "draft", Definition: {} })
    ).resolves.toEqual({ valid: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 20503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchFlow(FLOW_SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 20503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthenticated" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listFlows()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchFlow(FLOW_SID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fetchFlow(FLOW_SID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects header values containing CRLF and non-http base URLs", async () => {
    const client = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(client.buildUrl("/v2/Flows").toString()).toBe("https://studio.twilio.com/v2/Flows");
    const unsafe = new OrchidClient({ headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(unsafe.fetchFlow(FLOW_SID)).rejects.toThrow("Invalid CRLF sequence");
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/v2/Flows")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([...specOperations]);
    expect(MCP_SERVER.listTools()).toHaveLength(specOperations.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_flow handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ sid: FLOW_SID, friendly_name: "Demo" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_flow");
    if (!tool) {
      throw new Error("fetch_flow tool missing");
    }
    const result = await tool.handler({ Sid: FLOW_SID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ sid: FLOW_SID, friendly_name: "Demo" });
  });

  test("create_execution validates input and maps HTTP failures to tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_execution", { FlowSid: "nope", To: "+1", From: "+2" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_execution", {
      FlowSid: FLOW_SID,
      To: "+15551234567",
      From: "+15557654321",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete_flow reports a 204 result and unknown tools return an error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 204 })).fetch })
    );
    const deleted = await server.callTool("delete_flow", { Sid: FLOW_SID });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("204 No Content");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("fetch_execution_step_context passes every path parameter to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ step_sid: STEP_SID, context: { a: 1 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("fetch_execution_step_context", {
      FlowSid: FLOW_SID,
      ExecutionSid: EXECUTION_SID,
      StepSid: STEP_SID,
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/v2/Flows/${FLOW_SID}/Executions/${EXECUTION_SID}/Steps/${STEP_SID}/Context`
    );
  });
});
