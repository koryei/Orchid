import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  encodePathParam,
  sanitizeHeaderValue,
} from "../src/index";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(
  respond: (request: RecordedRequest, attempt: number) => Response | Promise<Response>
): { fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(request);
    return respond(request, calls.length);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  throw new Error(`expected ApiError, received: ${String(error)}`);
}

function specEndpointKeys(): string[] {
  const specUrl = new URL("../../../specs/valid/apisguru-apis-apacta.com-0.0.42-openapi.json", import.meta.url);
  const doc = JSON.parse(readFileSync(specUrl, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (operations[method] !== undefined) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("matches every (METHOD, path) of the OpenAPI document, once each", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.slice().sort()).toEqual(specEndpointKeys());
    expect(keys).toContain("GET /ping");
    expect(keys).toContain("POST /materials/{material_id}/rentals/checkout/");
    expect(keys).toContain("DELETE /users/{user_id}/integration_settings/{integration_settings_user_id}");
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
  });
});

describe("OrchidClient", () => {
  test("performs a GET with query parameters and api key", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ success: true, data: [] }));
    const client = new OrchidClient({ apiKey: "key-123", fetch });
    const result = await client.request<{ success: boolean }>("GET", "/cities", {
      query: { name: "Aarhus", include_all: true },
    });
    expect(result.success).toBe(true);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]!.url);
    expect(url.origin).toBe("https://app.apacta.com");
    expect(url.pathname).toBe("/api/v1/cities");
    expect(url.searchParams.get("name")).toBe("Aarhus");
    expect(url.searchParams.get("include_all")).toBe("true");
    expect(url.searchParams.get("api_key")).toBe("key-123");
    expect(calls[0]!.method).toBe("GET");
    expect(calls[0]!.headers.get("Accept")).toBe("application/json");
  });

  test("fills path parameters and sends a JSON body with the auth token", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ success: true }, 201));
    const client = new OrchidClient({ authToken: "token-abc", fetch });
    await client.request("POST", "/companies/{company_id}/integration_settings", {
      path: { company_id: "3f1c2b7a" },
      body: { integration_setting_id: "x", value: "y" },
    });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]!.url).pathname).toBe("/api/v1/companies/3f1c2b7a/integration_settings");
    expect(calls[0]!.method).toBe("POST");
    expect(calls[0]!.headers.get("x-auth-token")).toBe("token-abc");
    expect(calls[0]!.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]!.body).toBe(JSON.stringify({ integration_setting_id: "x", value: "y" }));
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_request, attempt) =>
      attempt === 1 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean }>("GET", "/ping");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError with status and body on 404 without retrying", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ success: false, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const error = toApiError(
      await client.request("GET", "/contacts/{contact_id}", { path: { contact_id: "abc" } }).catch((e: unknown) => e)
    );
    expect(error.status).toBe(404);
    expect(error.body).toEqual({ success: false, message: "missing" });
    expect(calls).toHaveLength(1);
  });

  test("rejects traversal path parameters and CRLF headers", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch });
    await expect(client.request("GET", "/contacts/{contact_id}", { path: { contact_id: "../admin" } })).rejects.toThrow(
      /Unsafe path parameter/
    );
    await expect(client.request("GET", "/ping", { headers: { "X-Test": "value\r\nInjected: 1" } })).rejects.toThrow(
      /CRLF/
    );
    expect(() => sanitizeHeaderValue("ok")).not.toThrow();
    expect(encodePathParam("a b")).toBe("a%20b");
  });

  test("delegates to a sub-path base URL when configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ status: "ok" }));
    const client = new OrchidClient({ baseUrl: "https://api.example.test/v2", fetch });
    const ping = await client.ping();
    expect(ping.status).toBe("ok");
    expect(new URL(calls[0]!.url).pathname).toBe("/v2/ping");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("handler calls the SDK and returns MCP text content", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ success: true, data: [{ id: "1" }] }));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = server.tools.find((entry) => entry.method === "GET" && entry.path === "/contacts/{contact_id}");
    expect(tool).toBeDefined();
    const result = await tool!.handler({ path: { contact_id: "c-1" }, query: { include: "Contacts" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]!.type).toBe("text");
    expect(JSON.parse(result.content[0]!.text)).toEqual({ success: true, data: [{ id: "1" }] });
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe("/api/v1/contacts/c-1");
    expect(url.searchParams.get("include")).toBe("Contacts");
    expect(calls[0]!.method).toBe("GET");
  });

  test("handler reports missing path parameters and HTTP failures as isError", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ success: false }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const missing = await server.callTool("get_invoices_by_invoice_id", {});
    expect(missing.isError).toBe(true);
    expect(missing.content[0]!.text).toContain("Missing required path parameter");
    const failing = await server.callTool("get_invoices_by_invoice_id", { path: { invoice_id: "inv-1" } });
    expect(failing.isError).toBe(true);
    expect(failing.content[0]!.text).toContain("500");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
