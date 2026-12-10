import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudDebuggerClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall) => Response | Promise<Response>
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: fetchFn, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://clouddebugger.googleapis.com";

describe("SDK_ENDPOINTS", () => {
  test("declares all 8 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain("POST /v2/controller/debuggees/register");
    expect(keys).toContain("GET /v2/controller/debuggees/{debuggeeId}/breakpoints");
    expect(keys).toContain("PUT /v2/controller/debuggees/{debuggeeId}/breakpoints/{id}");
    expect(keys).toContain("GET /v2/debugger/debuggees");
    expect(keys).toContain("GET /v2/debugger/debuggees/{debuggeeId}/breakpoints");
    expect(keys).toContain("POST /v2/debugger/debuggees/{debuggeeId}/breakpoints/set");
    expect(keys).toContain("DELETE /v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}");
    expect(keys).toContain("GET /v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}");
  });

  test("every operationId is unique and non-empty", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.length).toBeGreaterThan(0);
  });
});

describe("CloudDebuggerClient", () => {
  test("controllerDebuggeesRegister posts JSON to the register endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ agentId: "agent-1", debuggee: { id: "d-1" } }));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1 });
    const res = await client.controllerDebuggeesRegister({
      debuggee: { project: "proj", uniquifier: "u", description: "app", agentVersion: "v1" },
    });
    expect(res.agentId).toBe("agent-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v2/controller/debuggees/register`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      debuggee: { project: "proj", uniquifier: "u", description: "app", agentVersion: "v1" },
    });
  });

  test("controllerBreakpointsList sends path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ breakpoints: [], waitExpired: true }));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1 });
    const res = await client.controllerBreakpointsList("debuggee-1", {
      agentId: "agent-9",
      successOnTimeout: true,
      waitToken: "init",
    });
    expect(res.waitExpired).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/controller/debuggees/debuggee-1/breakpoints");
    expect(url.searchParams.get("agentId")).toBe("agent-9");
    expect(url.searchParams.get("successOnTimeout")).toBe("true");
    expect(url.searchParams.get("waitToken")).toBe("init");
  });

  test("controllerBreakpointsUpdate puts the breakpoint body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1 });
    await client.controllerBreakpointsUpdate("d-1", "bp-1", { breakpoint: { id: "bp-1" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${BASE}/v2/controller/debuggees/d-1/breakpoints/bp-1`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ breakpoint: { id: "bp-1" } });
  });

  test("debuggerDebuggeesList forwards clientVersion, includeInactive and project", async () => {
    const { fetch, calls } = mockFetch(() => json({ debuggees: [{ id: "d-1" }] }));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1 });
    const res = await client.debuggerDebuggeesList({
      clientVersion: "google.com/intellij/v1",
      includeInactive: false,
      project: "123456",
    });
    expect(res.debuggees?.[0]?.id).toBe("d-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/debugger/debuggees");
    expect(url.searchParams.get("clientVersion")).toBe("google.com/intellij/v1");
    expect(url.searchParams.get("includeInactive")).toBe("false");
    expect(url.searchParams.get("project")).toBe("123456");
  });

  test("debuggerBreakpointsList maps action.value and filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ breakpoints: [{ id: "bp-1" }], nextWaitToken: "t2" }));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1 });
    const res = await client.debuggerBreakpointsList("d-1", {
      actionValue: "LOG",
      includeAllUsers: true,
      stripResults: false,
    });
    expect(res.nextWaitToken).toBe("t2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/debugger/debuggees/d-1/breakpoints");
    expect(url.searchParams.get("action.value")).toBe("LOG");
    expect(url.searchParams.get("includeAllUsers")).toBe("true");
    expect(url.searchParams.get("stripResults")).toBe("false");
  });

  test("debuggerBreakpointsSet posts the breakpoint and canary option", async () => {
    const { fetch, calls } = mockFetch(() => json({ breakpoint: { id: "new-bp" } }));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1 });
    const res = await client.debuggerBreakpointsSet(
      "d-1",
      { location: { path: "main.go", line: 12 } },
      { canaryOption: "CANARY_OPTION_TRY_ENABLE", clientVersion: "v1" }
    );
    expect(res.breakpoint?.id).toBe("new-bp");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v2/debugger/debuggees/d-1/breakpoints/set");
    expect(url.searchParams.get("canaryOption")).toBe("CANARY_OPTION_TRY_ENABLE");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: { path: "main.go", line: 12 } });
  });

  test("debuggerBreakpointsDelete and debuggerBreakpointsGet hit distinct methods", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "DELETE" ? json({}) : json({ breakpoint: { id: "bp-7", isFinalState: true } })
    );
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1 });
    await client.debuggerBreakpointsDelete("d-1", "bp-7", { clientVersion: "v1" });
    const got = await client.debuggerBreakpointsGet("d-1", "bp-7", { clientVersion: "v1" });
    expect(got.breakpoint?.id).toBe("bp-7");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("GET");
    expect(calls[0]?.url).toContain("/v2/debugger/debuggees/d-1/breakpoints/bp-7");
    expect(calls[1]?.url).toContain("clientVersion=v1");
  });

  test("retries 503 then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "unavailable" }, 503, { "Retry-After": "0" });
      return json({ debuggees: [] });
    });
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const res = await client.debuggerDebuggeesList();
    expect(res.debuggees).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError on non-retryable 404", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "not found" } }, 404));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1, maxRetries: 0 });
    await expect(client.debuggerBreakpointsGet("d-1", "missing")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal in path parameters", () => {
    const client = new CloudDebuggerClient();
    expect(() =>
      client.buildUrl("/v2/debugger/debuggees/{debuggeeId}/breakpoints", {
        debuggeeId: "../../etc/passwd",
      })
    ).toThrow();
  });

  test("rejects CRLF injection in headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CloudDebuggerClient({
      fetch,
      baseDelayMs: 1,
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(client.debuggerDebuggeesList()).rejects.toThrow(/CRLF/);
  });

  test("passes an OAuth bearer token from getAccessToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ debuggees: [] }));
    const client = new CloudDebuggerClient({ fetch, baseDelayMs: 1, getAccessToken: () => "tok-123" });
    await client.debuggerDebuggeesList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS covers all 8 endpoints with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(toolKeys).toEqual(sdkKeys);
  });

  test("callTool dispatches debugger_breakpoints_get to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ breakpoint: { id: "bp-3" } }));
    const server = createMcpServer(new CloudDebuggerClient({ fetch, baseDelayMs: 1 }));
    const result = await server.callTool("debugger_breakpoints_get", {
      debuggeeId: "d-1",
      breakpointId: "bp-3",
      clientVersion: "v1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ breakpoint: { id: "bp-3" } });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toContain("/v2/debugger/debuggees/d-1/breakpoints/bp-3");
  });

  test("callTool executes debugger_debuggees_list", async () => {
    const { fetch } = mockFetch(() => json({ debuggees: [{ id: "d-1", description: "svc" }] }));
    const server = createMcpServer(new CloudDebuggerClient({ fetch, baseDelayMs: 1 }));
    const result = await server.callTool("debugger_debuggees_list", { project: "42" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.debuggees[0].id).toBe("d-1");
  });

  test("callTool validates input and returns an error result for bad input", async () => {
    const server = createMcpServer(new CloudDebuggerClient());
    const result = await server.callTool("debugger_breakpoints_get", { debuggeeId: "" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("callTool surfaces API failures as error results", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new CloudDebuggerClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("controller_breakpoints_list", { debuggeeId: "d-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("403");
  });

  test("callTool reports unknown tools", async () => {
    const server = createMcpServer(new CloudDebuggerClient());
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("callTool executes controller_debuggees_register and debugger_breakpoints_set", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.includes("/register") ? json({ agentId: "a-1" }) : json({ breakpoint: { id: "bp-9" } })
    );
    const server = createMcpServer(new CloudDebuggerClient({ fetch, baseDelayMs: 1 }));
    const registered = await server.callTool("controller_debuggees_register", {
      body: { debuggee: { project: "p" } },
    });
    expect(registered.isError).toBeUndefined();
    const set = await server.callTool("debugger_breakpoints_set", {
      debuggeeId: "d-1",
      body: { action: "LOG", logMessageFormat: "hi $0" },
    });
    expect(set.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.url).toContain("/v2/debugger/debuggees/d-1/breakpoints/set");
  });
});
