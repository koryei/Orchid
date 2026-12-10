import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, StudioApiError, StudioClient, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const FLOW_SID = `FW${"a".repeat(32)}`;
const ENGAGEMENT_SID = `FN${"b".repeat(32)}`;
const EXECUTION_SID = `FN${"c".repeat(32)}`;
const STEP_SID = `FT${"d".repeat(32)}`;

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as unknown as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): StudioClient {
  return new StudioClient({
    baseUrl: "https://studio.twilio.com",
    accountSid: `AC${"0".repeat(32)}`,
    authToken: "test-auth-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("StudioClient", () => {
  test("listFlows issues an authenticated GET with pagination query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { flows: [{ sid: FLOW_SID }], meta: { page: 0 } }));
    const client = makeClient(fetch);
    const result = (await client.listFlows({ PageSize: 10, Page: 0 })) as { flows: unknown[] };
    expect(result.flows).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://studio.twilio.com/v1/Flows?PageSize=10&Page=0");
    expect(calls[0]?.headers.get("Authorization")).toStartWith("Basic ");
  });

  test("fetchFlow interpolates the flow SID into the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: FLOW_SID, friendly_name: "demo" }));
    const client = makeClient(fetch);
    const flow = (await client.fetchFlow(FLOW_SID)) as { friendly_name: string };
    expect(flow.friendly_name).toBe("demo");
    expect(calls[0]?.url).toBe(`https://studio.twilio.com/v1/Flows/${FLOW_SID}`);
  });

  test("deleteFlow accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteFlow(FLOW_SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://studio.twilio.com/v1/Flows/${FLOW_SID}`);
  });

  test("createExecution submits a urlencoded form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: EXECUTION_SID, status: "active" }));
    const client = makeClient(fetch);
    const execution = (await client.createExecution(FLOW_SID, {
      To: "+16175551212",
      From: "+16175551213",
      Parameters: '{"name":"Zeke"}',
    })) as { status: string };
    expect(execution.status).toBe("active");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("To")).toBe("+16175551212");
    expect(body.get("From")).toBe("+16175551213");
    expect(body.get("Parameters")).toBe('{"name":"Zeke"}');
  });

  test("updateExecution sends the Status form field", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sid: EXECUTION_SID, status: "ended" }));
    const client = makeClient(fetch);
    await client.updateExecution(FLOW_SID, EXECUTION_SID, { Status: "ended" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://studio.twilio.com/v1/Flows/${FLOW_SID}/Executions/${EXECUTION_SID}`);
    expect(new URLSearchParams(String(calls[0]?.body)).get("Status")).toBe("ended");
  });

  test("fetchExecutionStepContext reaches the nested step context resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { context: { widget: "Say" } }));
    const client = makeClient(fetch);
    const context = (await client.fetchExecutionStepContext(FLOW_SID, EXECUTION_SID, STEP_SID)) as {
      context: { widget: string };
    };
    expect(context.context.widget).toBe("Say");
    expect(calls[0]?.url).toBe(
      `https://studio.twilio.com/v1/Flows/${FLOW_SID}/Executions/${EXECUTION_SID}/Steps/${STEP_SID}/Context`
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { flows: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    await client.listFlows();
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "too many requests" }, { "Retry-After": "1" })
        : jsonResponse(200, { flows: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await client.listFlows();
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a StudioApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { message: "The requested resource was not found", code: 20404, status: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.fetchFlow(FLOW_SID).catch((error: unknown) => error);
    expect(err instanceof StudioApiError).toBe(true);
    const apiError = err as StudioApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { code: number }).code).toBe(20404);
  });

  test("refreshes credentials through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new StudioClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listFlows();
    await client.listFlows();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof globalThis.fetch;
    const client = new StudioClient({ fetch: hanging, maxRetries: 0, timeoutMs: 10 });
    await expect(client.listFlows()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://studio.twilio.com", "/v1/Flows/{Sid}", { Sid: "FW 1" }, { Page: 2, PageToken: undefined });
    expect(url).toBe("https://studio.twilio.com/v1/Flows/FW%201?Page=2");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://studio.twilio.com", "/v1/Flows/{Sid}", { Sid: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Flows")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://studio.twilio.com", "/v1/Flows/{Sid}", {})).toThrow();
  });

  test("does not let query values inject CRLF into the URL", () => {
    const url = buildUrl("https://studio.twilio.com", "/v1/Flows", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_flows handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { flows: [{ sid: FLOW_SID }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_flows", { PageSize: 5 }, client);
    expect(result).toEqual({ flows: [{ sid: FLOW_SID }] });
    expect(calls[0]?.url).toBe("https://studio.twilio.com/v1/Flows?PageSize=5");
  });

  test("create_engagement handler validates and forwards the form", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { sid: ENGAGEMENT_SID }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_engagement",
      { FlowSid: FLOW_SID, To: "+16175551212", From: "+16175551213" },
      client
    );
    expect(result).toEqual({ sid: ENGAGEMENT_SID });
    expect(calls[0]?.method).toBe("POST");
    const body = new URLSearchParams(String(calls[0]?.body));
    expect(body.get("To")).toBe("+16175551212");
  });

  test("update_execution handler rejects a status the API cannot set", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS_BY_NAME.get("update_execution");
    expect(tool?.inputSchema.safeParse({ FlowSid: FLOW_SID, Sid: EXECUTION_SID, Status: "ended" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ FlowSid: FLOW_SID, Sid: EXECUTION_SID, Status: "paused" }).success).toBe(false);
    await expect(
      callMcpTool("update_execution", { FlowSid: FLOW_SID, Sid: EXECUTION_SID, Status: "paused" }, client)
    ).rejects.toThrow();
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("fetch_flow");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: FLOW_SID, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: "not-a-flow-sid" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Sid: FLOW_SID }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });
});
