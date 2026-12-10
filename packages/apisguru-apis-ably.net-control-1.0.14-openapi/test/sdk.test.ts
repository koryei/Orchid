import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ControlApiError, ControlClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): ControlClient {
  return new ControlClient({
    baseUrl: "https://control.ably.net/v1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("ControlClient", () => {
  test("listApps issues a bearer-authenticated GET on the account apps path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ id: "app-1", name: "demo" }]));
    const client = makeClient(fetch);
    const apps = await client.listApps("acct-1");
    expect(apps).toEqual([{ id: "app-1", name: "demo" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/accounts/acct-1/apps");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createApp sends a JSON body and returns the created app", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "app-2", name: "created" }));
    const client = makeClient(fetch);
    const app = await client.createApp("acct-1", { name: "created", tlsOnly: true });
    expect(app.id).toBe("app-2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "created", tlsOnly: true });
  });

  test("updateKey interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "key-9", name: "renamed" }));
    const client = makeClient(fetch);
    const key = await client.updateKey("app-1", "key-9", { name: "renamed" });
    expect(key.name).toBe("renamed");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/apps/app-1/keys/key-9");
  });

  test("revokeKey tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.revokeKey("app-1", "key-9")).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/apps/app-1/keys/key-9/revoke");
  });

  test("deleteQueue accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteQueue("app-1", "queue-3")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/apps/app-1/queues/queue-3");
  });

  test("uploadApnsP12 submits a multipart form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "app-1" }));
    const client = makeClient(fetch);
    await client.uploadApnsP12("app-1", { p12File: "base64-cert", p12Pass: "secret" });
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/apps/app-1/pkcs12");
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });

  test("deleteNamespace and deleteRule accept empty 204 responses", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await client.deleteNamespace("app-1", "ns-1");
    await client.deleteRule("app-1", "rule-1");
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/apps/app-1/namespaces/ns-1");
    expect(calls[1]?.url).toBe("https://control.ably.net/v1/apps/app-1/rules/rule-1");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, [{ id: "app-1" }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const apps = await client.listApps("acct-1");
    expect(apps).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { account: { id: "a", name: "Acme" } })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const me = await client.getMe();
    expect(me.account?.name).toBe("Acme");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ControlApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { message: "App not found", code: 40400, statusCode: 404, href: "/apps" })
    );
    const client = makeClient(fetch);
    const err = await client.listApps("acct-1").catch((caught: unknown) => caught);
    expect(err instanceof ControlApiError).toBe(true);
    const apiError = err as ControlApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("App not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ControlClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getMe();
    await client.getMe();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://control.ably.net/v1",
      "/apps/{app_id}/keys",
      { app_id: "app 1" },
      { limit: 10, cursor: undefined }
    );
    expect(url).toBe("https://control.ably.net/v1/apps/app%201/keys?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://control.ably.net/v1", "/apps/{app_id}", { app_id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/me")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://control.ably.net/v1", "/apps/{app_id}/keys")).toThrow(
      "Missing required path parameter: app_id"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://control.ably.net/v1", "/me", undefined, { q: "a\r\nX-Injected: 1" });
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

  test("list_apps handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ id: "app-1" }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_apps", { account_id: "acct-1" }, client);
    expect(result).toEqual([{ id: "app-1" }]);
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/accounts/acct-1/apps");
  });

  test("create_queue handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "queue-1", name: "q" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_queue",
      { app_id: "app-1", body: { name: "q", ttl: 60, maxLength: 100, region: "us-east-1" } },
      client
    );
    expect(result).toEqual({ id: "queue-1", name: "q" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "q", ttl: 60, maxLength: 100, region: "us-east-1" });
  });

  test("create_key handler forwards channels and capabilities", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "key-1" }));
    const client = makeClient(fetch);
    const body = { name: "server", channels: "*", capabilities: ["publish", "subscribe"] };
    const result = await callMcpTool("create_key", { app_id: "app-1", body }, client);
    expect(result).toEqual({ id: "key-1" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("get_rule handler interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "rule-1", ruleType: "http" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_rule", { app_id: "app-1", rule_id: "rule-1" }, client);
    expect(result).toEqual({ id: "rule-1", ruleType: "http" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/apps/app-1/rules/rule-1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_apps");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ account_id: "acct-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ account_id: "acct-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("get_me handler is parameterless and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { account: { id: "a", name: "Acme" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_me", {}, client);
    expect(result).toEqual({ account: { id: "a", name: "Acme" } });
    expect(calls[0]?.url).toBe("https://control.ably.net/v1/me");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-ably.net-control-1.0.14-openapi", "test"))).toBe(true);
  });
});
