import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, WhatsAppApiError, WhatsAppClient, buildUrl } from "../src/client";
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
): WhatsAppClient {
  return new WhatsAppClient({
    baseUrl: "http://whatsapp.local",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("WhatsAppClient", () => {
  test("getAllGroups issues a bearer-authenticated GET on /groups", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { groups: [{ id: "g-1", creation_time: 1 }] }));
    const client = makeClient(fetch);
    const groups = await client.getAllGroups();
    expect(groups.groups).toEqual([{ id: "g-1", creation_time: 1 }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://whatsapp.local/groups");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("sendMessage sends a JSON body and returns the message envelope", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { messages: [{ id: "m-1" }] }));
    const client = makeClient(fetch);
    const res = await client.sendMessage({ to: "15551234567", type: "text", text: { body: "hi" } });
    expect(res.messages?.[0]?.id).toBe("m-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ to: "15551234567", type: "text", text: { body: "hi" } });
  });

  test("getUser interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { users: [{ username: "admin", ROLES: "ROLE_ADMIN" }] }));
    const client = makeClient(fetch);
    const user = await client.getUser("admin");
    expect(user.users?.[0]?.ROLES).toBe("ROLE_ADMIN");
    expect(calls[0]?.url).toBe("http://whatsapp.local/users/admin");
  });

  test("getMetrics forwards the format query parameter", async () => {
    const { fetch, calls } = mockTransport(() => new Response("# HELP up 1", { status: 200, headers: { "Content-Type": "text/plain" } }));
    const client = makeClient(fetch);
    const metrics = await client.getMetrics("prometheus");
    expect(metrics).toBe("# HELP up 1");
    expect(calls[0]?.url).toBe("http://whatsapp.local/metrics?format=prometheus");
  });

  test("deleteMedia accepts an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteMedia("media-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("http://whatsapp.local/media/media-1");
  });

  test("getGroupIconBinary decodes a binary response into an ArrayBuffer", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const { fetch, calls } = mockTransport(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "image/png" } })
    );
    const client = makeClient(fetch);
    const buf = await client.getGroupIconBinary("g-1");
    expect(buf instanceof ArrayBuffer).toBe(true);
    expect(new Uint8Array(buf)).toEqual(bytes);
    expect(calls[0]?.url).toBe("http://whatsapp.local/groups/g-1/icon");
  });

  test("setGroupIcon submits a multipart form body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.setGroupIcon("g-1", new Blob(["icon"], { type: "image/png" }));
    expect(calls[0]?.url).toBe("http://whatsapp.local/groups/g-1/icon");
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });

  test("demoteGroupAdmin sends a DELETE with a JSON body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.demoteGroupAdmin("g-1", { wa_ids: ["1", "2"] });
    expect(calls[0]?.method).toBe("DELETE");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ wa_ids: ["1", "2"] });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { title: "unavailable" }) : jsonResponse(200, { groups: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const groups = await client.getAllGroups();
    expect(groups.groups).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { title: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { users: [{ username: "admin" }] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const res = await client.getUser("admin");
    expect(res.users?.[0]?.username).toBe("admin");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a WhatsAppApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { errors: [{ code: 404, title: "User not found" }] }));
    const client = makeClient(fetch);
    const err = await client.getUser("ghost").catch((caught: unknown) => caught);
    expect(err instanceof WhatsAppApiError).toBe(true);
    const apiError = err as WhatsAppApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { errors: { title: string }[] }).errors[0]?.title).toBe("User not found");
  });

  test("single-flights concurrent token refreshes", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new WhatsAppClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getSupportInfo(), client.getSupportInfo(), client.getSupportInfo()]);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("falls back to HTTP basic auth when credentials are configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { users: [] }));
    const client = new WhatsAppClient({ fetch, maxRetries: 0, username: "admin", password: "secret" });
    await client.loginUser({ new_password: "next" });
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("admin:secret")}`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ new_password: "next" });
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new WhatsAppClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getAllGroups()).rejects.toThrow();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("http://whatsapp.local", "/users/{UserUsername}", { UserUsername: "admin user" }, { limit: 10, cursor: undefined });
    expect(url).toBe("http://whatsapp.local/users/admin%20user?limit=10");
  });

  test("keeps the base path prefix of the server URL", () => {
    expect(buildUrl("http://example.com/v1", "/health")).toBe("http://example.com/v1/health");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("http://whatsapp.local", "/users/{UserUsername}", { UserUsername: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/health")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("http://whatsapp.local", "/media/{MediaId}")).toThrow("Missing required path parameter: MediaId");
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("http://whatsapp.local", "/health", undefined, { q: "a\r\nX-Injected: 1" });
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

  test("get_all_groups handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { groups: [{ id: "g-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_all_groups", {}, client);
    expect(result).toEqual({ groups: [{ id: "g-1" }] });
    expect(calls[0]?.url).toBe("http://whatsapp.local/groups");
  });

  test("check_contact handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { contacts: [{ input: "1", status: "valid" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("check_contact", { contacts: ["15551234567"], blocking: "wait" }, client);
    expect(result).toEqual({ contacts: [{ input: "1", status: "valid" }] });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ contacts: ["15551234567"], blocking: "wait" });
  });

  test("send_message handler forwards the text message", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { messages: [{ id: "m-2" }] }));
    const client = makeClient(fetch);
    const body = { to: "15551234567", type: "text", text: { body: "hello" } };
    const result = await callMcpTool("send_message", body, client);
    expect(result).toEqual({ messages: [{ id: "m-2" }] });
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("get_user handler interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { users: [{ username: "admin" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_user", { UserUsername: "admin" }, client);
    expect(result).toEqual({ users: [{ username: "admin" }] });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://whatsapp.local/users/admin");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_user");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ UserUsername: "admin", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ UserUsername: "admin" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("check_health handler is parameterless and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { health: { "host:1": { role: "coreapp" } } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("check_health", {}, client);
    expect(result).toEqual({ health: { "host:1": { role: "coreapp" } } });
    expect(calls[0]?.url).toBe("http://whatsapp.local/health");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("every tool schema rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ __unexpected__: 1 });
      expect(parsed.success).toBe(false);
    }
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-whatsapp.local-1.0-openapi", "test"))).toBe(true);
  });
});
