import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BunqApiError, BunqClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, pathParamNames } from "../src/mcp";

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
): BunqClient {
  return new BunqClient({
    baseUrl: "https://public-api.sandbox.bunq.com/v1",
    sessionToken: "session-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    requestId: () => "req-1",
  });
}

describe("SDK_ENDPOINTS", () => {
  test("is deduplicated, fully formed and non-empty", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("covers the bunq core resources", () => {
    const keys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect(keys.has("POST /installation")).toBe(true);
    expect(keys.has("POST /session-server")).toBe(true);
    expect(keys.has("GET /user")).toBe(true);
    expect(keys.has("GET /user/{userID}/monetary-account")).toBe(true);
  });
});

describe("BunqClient", () => {
  test("sends mandatory bunq headers and the session token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Response: [{ Id: { id: 1 } }] }));
    const client = makeClient(fetch);
    const result = await client.request("GET", "/user");
    expect(result).toEqual({ Response: [{ Id: { id: 1 } }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://public-api.sandbox.bunq.com/v1/user");
    expect(calls[0]?.headers.get("Cache-Control")).toBe("no-cache");
    expect(calls[0]?.headers.get("X-Bunq-Client-Authentication")).toBe("session-token");
    expect(calls[0]?.headers.get("X-Bunq-Client-Request-Id")).toBe("req-1");
    expect(calls[0]?.headers.get("X-Bunq-Geolocation")).toBe("0 0 0 0 000");
    expect(calls[0]?.headers.get("X-Bunq-Language")).toBe("en_US");
  });

  test("interpolates path parameters and serialises a JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Response: [] }));
    const client = makeClient(fetch);
    const body = { amount: { value: "12.50", currency: "EUR" }, description: "Payment for drinks." };
    await client.request("POST", "/user/{userID}/monetary-account/{monetary-accountID}/payment", {
      pathParams: { userID: 126, "monetary-accountID": 222 },
      body,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://public-api.sandbox.bunq.com/v1/user/126/monetary-account/222/payment");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("appends query parameters and drops undefined ones", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Response: [] }));
    const client = makeClient(fetch);
    await client.request("GET", "/user/{userID}/payment", {
      pathParams: { userID: 1 },
      query: { count: 25, older_id: undefined },
    });
    expect(calls[0]?.url).toBe("https://public-api.sandbox.bunq.com/v1/user/1/payment?count=25");
  });

  test("call() dispatches by operationId from the manifest", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Response: [] }));
    const client = makeClient(fetch);
    const target = SDK_ENDPOINTS.find((ep) => ep.method === "GET" && ep.path === "/user");
    expect(target).toBeDefined();
    const params: Record<string, string> = {};
    for (const name of pathParamNames(target?.path ?? "")) {
      params[name] = "1";
    }
    await client.call(String(target?.operationId), { pathParams: params });
    expect(calls[0]?.url).toBe("https://public-api.sandbox.bunq.com/v1/user");
  });

  test("call() rejects an unknown operationId", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.call("NOPE_Operation", {})).rejects.toThrow("Unknown operationId");
  });

  test("uses the installation token when no session token exists", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new BunqClient({
      fetch,
      installationToken: "install-token",
      maxRetries: 0,
    });
    await client.request("POST", "/device-server", { body: { secret: "sandbox_key" } });
    expect(calls[0]?.headers.get("X-Bunq-Client-Authentication")).toBe("install-token");
  });

  test("setSessionToken replaces the authentication header value", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    client.setSessionToken("rotated");
    await client.request("GET", "/user");
    expect(calls[0]?.headers.get("X-Bunq-Client-Authentication")).toBe("rotated");
  });

  test("surfaces a BunqApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(400, { Error: [{ error_description: "Parameter is missing" }] })
    );
    const client = makeClient(fetch);
    const err = await client.request("GET", "/user").catch((caught: unknown) => caught);
    expect(err instanceof BunqApiError).toBe(true);
    const apiError = err as BunqApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { Error: { error_description: string }[] }).Error[0]?.error_description).toBe(
      "Parameter is missing"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { Error: [] }) : jsonResponse(200, { Response: [{ Id: { id: 2 } }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.request("GET", "/user");
    expect(result).toEqual({ Response: [{ Id: { id: 2 } }] });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { Error: [] }, { "Retry-After": "0" }) : jsonResponse(200, { Response: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.request("GET", "/user");
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { Error: [] }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.request("GET", "/user")).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("tolerates an empty 200 response body", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.request("GET", "/user")).resolves.toBeUndefined();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.bunq.com/v1", "/user/{userID}/payment", { userID: "12 6" }, { count: 10 });
    expect(url).toBe("https://api.bunq.com/v1/user/12%206/payment?count=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.bunq.com/v1", "/user/{userID}", { userID: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/user")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.bunq.com/v1", "/user/{userID}/payment")).toThrow(
      "Missing required path parameter: userID"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.bunq.com/v1", "/user", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("handles a parameterless GET endpoint", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Response: [{ UserPerson: {} }] }));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS.find((t) => t.method === "GET" && t.path === "/user");
    expect(tool).toBeDefined();
    const result = await callMcpTool(String(tool?.name), {}, client);
    expect(result).toEqual({ Response: [{ UserPerson: {} }] });
    expect(calls[0]?.url).toBe("https://public-api.sandbox.bunq.com/v1/user");
  });

  test("forwards JSON bodies", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Response: [{ Id: { id: 7 } }] }));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS.find((t) => t.method === "POST" && t.path === "/session-server");
    expect(tool).toBeDefined();
    const body = { secret: "sandbox_key" };
    await callMcpTool(String(tool?.name), { body }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://public-api.sandbox.bunq.com/v1/session-server");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("interpolates multiple path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Response: [] }));
    const client = makeClient(fetch);
    const tool = MCP_TOOLS.find((t) => t.method === "GET" && t.path === "/user/{userID}/monetary-account/{itemId}");
    expect(tool).toBeDefined();
    await callMcpTool(String(tool?.name), { userID: 5, itemId: 9 }, client);
    expect(calls[0]?.url).toBe("https://public-api.sandbox.bunq.com/v1/user/5/monetary-account/9");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get(String(MCP_TOOLS[0]?.name));
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-bunq.com-1.0-openapi", "test"))).toBe(true);
  });

  test("pathParamNames extracts unique placeholders", () => {
    expect(pathParamNames("/user/{userID}/monetary-account/{monetary-accountID}/payment")).toEqual([
      "userID",
      "monetary-accountID",
    ]);
    expect(pathParamNames("/user")).toEqual([]);
  });
});
