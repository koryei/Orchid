import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { HomeGraphApiError, HomeGraphClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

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
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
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
): HomeGraphClient {
  return new HomeGraphClient({
    baseUrl: "https://homegraph.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("HomeGraphClient", () => {
  test("queryDevices posts a JSON body to /v1/devices:query with bearer auth", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { requestId: "req-1", payload: { devices: { "123": { on: true } } } })
    );
    const client = makeClient(fetch);
    const body = {
      agentUserId: "user-1",
      inputs: [{ payload: { devices: [{ id: "123" }] } }],
      requestId: "req-1",
    };
    const res = await client.queryDevices(body);
    expect(res.requestId).toBe("req-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://homegraph.googleapis.com/v1/devices:query");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("reportStateAndNotification forwards device states and notifications", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { requestId: "req-2" }));
    const client = makeClient(fetch);
    const body = {
      agentUserId: "user-1",
      requestId: "req-2",
      payload: { devices: { states: { "123": { on: true } }, notifications: { "123": { ObjectDetected: {} } } } },
    };
    const res = await client.reportStateAndNotification(body);
    expect(res.requestId).toBe("req-2");
    expect(calls[0]?.url).toBe("https://homegraph.googleapis.com/v1/devices:reportStateAndNotification");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("requestSync sends the async flag and tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.requestSync({ agentUserId: "user-1", async: true })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://homegraph.googleapis.com/v1/devices:requestSync");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ agentUserId: "user-1", async: true });
  });

  test("syncDevices returns the device list from the payload", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        requestId: "req-3",
        payload: { agentUserId: "1836.15267389", devices: [{ id: "123", type: "action.devices.types.OUTLET" }] },
      })
    );
    const client = makeClient(fetch);
    const res = await client.syncDevices({ agentUserId: "user-1", requestId: "req-3" });
    expect(res.payload?.devices?.[0]?.id).toBe("123");
    expect(calls[0]?.url).toBe("https://homegraph.googleapis.com/v1/devices:sync");
  });

  test("deleteAgentUser interpolates the path parameter and appends query params", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.deleteAgentUser("user 1", { requestId: "dbg-1", prettyPrint: false });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://homegraph.googleapis.com/v1/user%201?requestId=dbg-1&prettyPrint=false"
    );
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { requestId: "ok" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.syncDevices({ agentUserId: "user-1" });
    expect(res.requestId).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { requestId: "after-retry" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const res = await client.requestSync({ agentUserId: "user-1" });
    expect(res.requestId).toBe("after-retry");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a HomeGraphApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(400, { error: { code: 400, message: "Invalid argument", status: "INVALID_ARGUMENT" } })
    );
    const client = makeClient(fetch);
    const err = await client.queryDevices({ agentUserId: "user-1" }).catch((caught: unknown) => caught);
    expect(err instanceof HomeGraphApiError).toBe(true);
    const apiError = err as HomeGraphApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Invalid argument");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new HomeGraphClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.requestSync({ agentUserId: "user-1" });
    await client.requestSync({ agentUserId: "user-1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new HomeGraphClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    const err = await client.syncDevices({ agentUserId: "user-1" }).catch((caught: unknown) => caught);
    expect(err instanceof Error).toBe(true);
    expect((err as Error).message).toBe("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://homegraph.googleapis.com",
      "/v1/{agentUserId}",
      { agentUserId: "user 1" },
      { prettyPrint: true, alt: undefined }
    );
    expect(url).toBe("https://homegraph.googleapis.com/v1/user%201?prettyPrint=true");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://homegraph.googleapis.com", "/v1/{agentUserId}", { agentUserId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/devices:sync")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://homegraph.googleapis.com", "/v1/{agentUserId}")).toThrow(
      "Missing required path parameter: agentUserId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://homegraph.googleapis.com", "/v1/devices:sync", undefined, {
      fields: "a\r\nX-Injected: 1",
    });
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

  test("query_devices handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { requestId: "q-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "query_devices",
      { body: { agentUserId: "user-1", inputs: [{ payload: { devices: [{ id: "123" }] } }] } },
      client
    );
    expect(result).toEqual({ requestId: "q-1" });
    expect(calls[0]?.url).toBe("https://homegraph.googleapis.com/v1/devices:query");
  });

  test("report_state_and_notification handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { requestId: "r-1" }));
    const client = makeClient(fetch);
    const body = { agentUserId: "user-1", payload: { devices: { states: { "123": { on: false } } } } };
    const result = await callMcpTool("report_state_and_notification", { body }, client);
    expect(result).toEqual({ requestId: "r-1" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("delete_agent_user handler interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool("delete_agent_user", { agentUserId: "user-9", requestId: "dbg" }, client);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://homegraph.googleapis.com/v1/user-9?requestId=dbg");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("query_devices");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { agentUserId: "u", inputs: [] }, extra: true }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ body: { agentUserId: "u", inputs: [{ payload: { devices: [{ id: "1" }] } }] } })
        .success
    ).toBe(true);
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-homegraph-v1-openapi", "test"))
    ).toBe(true);
  });
});
