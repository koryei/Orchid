import { describe, expect, it, beforeEach } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  WafRegionalApiError,
  createClient,
  parseJson,
  targetFromPath,
  type OperationId,
} from "../src/client.js";
import { MCP_TOOLS, createMcpServer, toolInputSchema } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  target: string | null;
  contentType: string | null;
  body: string | null;
}

interface MockReply {
  status: number;
  payload: unknown;
}

function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

function createMockFetch(
  reply: (call: RecordedCall) => MockReply = () => ({ status: 200, payload: {} }),
): { calls: RecordedCall[]; impl: typeof fetch } {
  const calls: RecordedCall[] = [];
  const handler = async (input: URL | RequestInfo, init?: RequestInit): Promise<Response> => {
    const request = init ?? {};
    const signal = request.signal;
    if (signal?.aborted) throw abortError();
    const headers = new Headers(request.headers);
    const call: RecordedCall = {
      url: String(input),
      method: request.method ?? "GET",
      target: headers.get("X-Amz-Target"),
      contentType: headers.get("content-type"),
      body: typeof request.body === "string" ? request.body : null,
    };
    calls.push(call);
    const { status, payload } = reply(call);
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return { calls, impl: handler as typeof fetch };
}

const EXPECTED_OPERATION_COUNT = 81;

describe("SDK endpoint manifest", () => {
  it("exposes every OpenAPI operation exactly once as a POST action", () => {
    expect(SDK_ENDPOINTS.length).toBe(EXPECTED_OPERATION_COUNT);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSWAF_Regional_20161128.")).toBe(true);
      expect(targetFromPath(endpoint.path)).toBe(`AWSWAF_Regional_20161128.${endpoint.operationId}`);
    }
  });

  it("resolves the target marker only for action paths", () => {
    expect(targetFromPath("/#X-Amz-Target=Service.Ping")).toBe("Service.Ping");
    expect(targetFromPath("/health")).toBeNull();
  });
});

describe("WafRegionalClient", () => {
  let mock: ReturnType<typeof createMockFetch>;

  beforeEach(() => {
    mock = createMockFetch((call) =>
      call.target === null
        ? { status: 200, payload: { ok: true } }
        : { status: 200, payload: { ChangeToken: "token-123" } },
    );
  });

  it("sends GetChangeToken to the default base URL with the action header", async () => {
    const client = createClient({ fetch: mock.impl });
    const result = await client.call("GetChangeToken", { body: {} });
    expect(result).toEqual({ ChangeToken: "token-123" });
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/`);
    expect(call?.method).toBe("POST");
    expect(call?.target).toBe("AWSWAF_Regional_20161128.GetChangeToken");
    expect(call?.body).toBe("{}");
    expect(call?.contentType).toBe("application/json");
  });

  it("serializes the request body and honours a custom base URL", async () => {
    const client = createClient({ baseUrl: "https://waf-regional.eu-west-1.amazonaws.com", fetch: mock.impl });
    await client.operations.CreateIPSet({ body: { Name: "set", ChangeToken: "t" } });
    const call = mock.calls[0];
    expect(call?.url).toBe("https://waf-regional.eu-west-1.amazonaws.com/");
    expect(call?.target).toBe("AWSWAF_Regional_20161128.CreateIPSet");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ Name: "set", ChangeToken: "t" });
  });

  it("exposes a handler for every endpoint", () => {
    const client = createClient({ fetch: mock.impl });
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof client.operations[endpoint.operationId]).toBe("function");
    }
    expect(Object.keys(client.operations).length).toBe(EXPECTED_OPERATION_COUNT);
  });

  it("throws a typed error carrying status and payload on failure", async () => {
    mock = createMockFetch(() => ({ status: 480, payload: { message: "stale data" } }));
    const client = createClient({ fetch: mock.impl });
    let caught: unknown;
    try {
      await client.call("UpdateWebACL", { body: {} });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WafRegionalApiError);
    const apiError = caught as WafRegionalApiError;
    expect(apiError.status).toBe(480);
    expect(apiError.target).toBe("AWSWAF_Regional_20161128.UpdateWebACL");
    expect(apiError.payload).toEqual({ message: "stale data" });
  });

  it("aborts when the caller signal is already aborted", async () => {
    const client = createClient({ fetch: mock.impl });
    const controller = new AbortController();
    controller.abort();
    let caught: unknown;
    try {
      await client.call("ListRules", { signal: controller.signal });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).name).toBe("AbortError");
    expect(mock.calls.length).toBe(0);
  });

  it("parses JSON payloads and tolerates plain text", () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseJson("plain")).toBe("plain");
  });
});

describe("MCP server", () => {
  it("registers one tool per OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(EXPECTED_OPERATION_COUNT);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method.toUpperCase()} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  it("rejects unknown input keys with a strict schema", () => {
    expect(toolInputSchema.safeParse({ body: {} }).success).toBe(true);
    expect(toolInputSchema.safeParse({ body: {}, unexpected: true }).success).toBe(false);
    expect(toolInputSchema.safeParse({ timeoutMs: -1 }).success).toBe(false);
  });

  it("executes tool handlers against the SDK client", async () => {
    const mock = createMockFetch(() => ({ status: 200, payload: { Rules: [] } }));
    const server = createMcpServer({ fetch: mock.impl });
    expect(server.tools.length).toBe(EXPECTED_OPERATION_COUNT);
    const result = await server.callTool("ListRules", { body: { Limit: 10 } });
    expect(result).toEqual({ Rules: [] });
    expect(mock.calls[0]?.target).toBe("AWSWAF_Regional_20161128.ListRules");
    const names = server.listTools().map((tool) => tool.name);
    expect(names).toContain("UpdateXssMatchSet" as OperationId);
  });

  it("propagates validation errors for malformed tool input", async () => {
    const mock = createMockFetch();
    const server = createMcpServer({ fetch: mock.impl });
    let caught: unknown;
    try {
      await server.handlers.GetWebACL(toolInputSchema.parse({ bad: 1 }));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(caught?.constructor.name).toBe("ZodError");
  });
});
