import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, ZeitApiError, ZeitClient, buildUrl } from "../src/client";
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
): ZeitClient {
  return new ZeitClient({
    baseUrl: "https://api.zeit.co",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("ZeitClient", () => {
  test("getWebhooks issues a bearer-authenticated GET on the webhooks path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ id: "wh-1", name: "demo" }]));
    const client = makeClient(fetch);
    const hooks = await client.getWebhooks();
    expect(hooks).toEqual([{ id: "wh-1", name: "demo" }] as never);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.zeit.co/v1/integrations/webhooks");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createWebhook sends a JSON body and forwards the teamId query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "wh-2", name: "created" }));
    const client = makeClient(fetch);
    const hook = await client.createWebhook({ name: "created", url: "https://example.com/hook" }, { teamId: "team-1" });
    expect(hook.id).toBe("wh-2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.zeit.co/v1/integrations/webhooks?teamId=team-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "created", url: "https://example.com/hook" });
  });

  test("deleteWebhooks interpolates the colon-style path parameter", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteWebhooks("wh-9")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.zeit.co/v1/integrations/webhooks/wh-9");
  });

  test("getDomains returns the domains envelope", async () => {
    const payload = { domains: [{ id: "dom-1", name: "zeit.rocks", serviceType: "zeit.world" }] };
    const { fetch, calls } = mockTransport(() => jsonResponse(200, payload));
    const client = makeClient(fetch);
    const result = await client.getDomains({ teamId: "team-2" });
    expect(result.domains[0]?.id).toBe("dom-1");
    expect(calls[0]?.url).toBe("https://api.zeit.co/v4/domains?teamId=team-2");
  });

  test("getDomain interpolates the brace-style path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { domain: { id: "dom-1", name: "zeit.rocks" } }));
    const client = makeClient(fetch);
    const result = await client.getDomain("zeit.rocks");
    expect(result.domain.name).toBe("zeit.rocks");
    expect(calls[0]?.url).toBe("https://api.zeit.co/v4/domains/zeit.rocks");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, [])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const hooks = await client.getWebhooks();
    expect(hooks).toEqual([] as never);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { domains: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.getDomains();
    expect(result.domains).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ZeitApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "not_found", message: "domain missing", name: "zeit.rocks" } })
    );
    const client = makeClient(fetch);
    const err = await client.getDomain("zeit.rocks").catch((caught: unknown) => caught);
    expect(err instanceof ZeitApiError).toBe(true);
    const apiError = err as ZeitApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.detail?.message).toBe("domain missing");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { domains: [] }));
    let counter = 0;
    const client = new ZeitClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getDomains();
    await client.getDomains();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://api.zeit.co",
      "/v4/domains/{name}",
      { name: "my domain" },
      { teamId: "t 1", other: undefined }
    );
    expect(url).toBe("https://api.zeit.co/v4/domains/my%20domain?teamId=t+1");
  });

  test("supports colon-style path templates", () => {
    expect(buildUrl("https://api.zeit.co", "/v1/integrations/webhooks/:id", { id: "wh-1" })).toBe(
      "https://api.zeit.co/v1/integrations/webhooks/wh-1"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.zeit.co", "/v4/domains/{name}", { name: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v4/domains")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.zeit.co", "/v4/domains/{name}")).toThrow(
      "Missing required path parameter: name"
    );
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

  test("get_domains handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { domains: [{ id: "dom-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_domains", {}, client);
    expect(result).toEqual({ domains: [{ id: "dom-1" }] });
    expect(calls[0]?.url).toBe("https://api.zeit.co/v4/domains");
  });

  test("create_webhook handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "wh-1", name: "hook" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_webhook",
      { body: { name: "hook", url: "https://example.com/events" } },
      client
    );
    expect(result).toEqual({ id: "wh-1", name: "hook" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "hook", url: "https://example.com/events" });
  });

  test("get_domain handler interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { domain: { name: "zeit.rocks" } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_domain", { name: "zeit.rocks", teamId: "team-3" }, client);
    expect(result).toEqual({ domain: { name: "zeit.rocks" } });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.zeit.co/v4/domains/zeit.rocks?teamId=team-3");
  });

  test("delete_webhooks handler rejects unsafe ids before any request", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(callMcpTool("delete_webhooks", { id: "a/../b" }, client)).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_webhooks");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ teamId: "team-1" }).success).toBe(true);
    const domainTool = MCP_TOOLS_BY_NAME.get("get_domain");
    expect(domainTool?.inputSchema.safeParse({ name: "https://evil.example/x" }).success).toBe(false);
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-zeit.co-v2019-01-07-openapi", "test"))).toBe(true);
  });
});
