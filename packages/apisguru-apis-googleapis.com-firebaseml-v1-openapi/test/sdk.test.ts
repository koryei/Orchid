import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { FirebaseMlApiError, FirebaseMlClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): FirebaseMlClient {
  return new FirebaseMlClient({
    baseUrl: "https://firebaseml.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("FirebaseMlClient", () => {
  test("listOperations issues a bearer-authenticated GET on the operation collection", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { operations: [{ name: "operations/op-1", done: true }], nextPageToken: "next" })
    );
    const client = makeClient(fetch);
    const result = await client.listOperations("projects/demo/locations/us", { filter: "done=true", pageSize: 5 });
    expect(result.operations?.[0]?.name).toBe("operations/op-1");
    expect(result.nextPageToken).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin).toBe("https://firebaseml.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/locations/us");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("deleteOperation accepts an empty 200 body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteOperation("operations/op-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(String(calls[0]?.url)).toBe("https://firebaseml.googleapis.com/v1/operations/op-1");
  });

  test("cancelOperation posts an empty JSON object to the :cancel verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await client.cancelOperation("operations/op-2", {});
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url)).toBe("https://firebaseml.googleapis.com/v1/operations/op-2:cancel");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("forwards the standard Google API query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.deleteOperation("operations/op-3", {
      xgafv: "2",
      alt: "json",
      prettyPrint: true,
      key: "api-key",
      fields: "name",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("fields")).toBe("name");
    expect(url.searchParams.has("callback")).toBe(false);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listOperations("operations");
    expect(result.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0.01" })
        : jsonResponse(200, { operations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listOperations("operations");
    expect(result.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a FirebaseMlApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Operation not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.deleteOperation("operations/missing").catch((caught: unknown) => caught);
    expect(err instanceof FirebaseMlApiError).toBe(true);
    const apiError = err as FirebaseMlApiError;
    expect(apiError.status).toBe(404);
    const body = apiError.body as { error: { message: string } };
    expect(body.error.message).toBe("Operation not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new FirebaseMlClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.deleteOperation("operations/a");
    await client.deleteOperation("operations/b");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("keeps resource-name separators while encoding each segment", () => {
    const url = buildUrl("https://firebaseml.googleapis.com", "/v1/{name}", { name: "projects/demo/operations/op 1" });
    expect(url).toBe("https://firebaseml.googleapis.com/v1/projects/demo/operations/op%201");
  });

  test("appends defined query values only", () => {
    const url = buildUrl("https://firebaseml.googleapis.com", "/v1/{name}", { name: "operations/x" }, { pageSize: 10, filter: undefined });
    expect(url).toBe("https://firebaseml.googleapis.com/v1/operations/x?pageSize=10");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://firebaseml.googleapis.com", "/v1/{name}", { name: "operations/../admin" })).toThrow();
  });

  test("rejects percent-encoded and backslash path parameters", () => {
    expect(() => buildUrl("https://firebaseml.googleapis.com", "/v1/{name}", { name: "operations/%2e%2e" })).toThrow();
    expect(() => buildUrl("https://firebaseml.googleapis.com", "/v1/{name}", { name: "operations\\admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "operations/x" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://firebaseml.googleapis.com", "/v1/{name}", {})).toThrow("Missing required path parameter");
  });
});

describe("header safety", () => {
  test("refuses CR/LF injection in header values", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new FirebaseMlClient({ fetch, maxRetries: 0, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.deleteOperation("operations/x")).rejects.toThrow("CR or LF");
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

  test("list_operations handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [{ name: "operations/op-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_operations", { name: "projects/demo/locations/us", pageSize: 2 }, client);
    expect(result).toEqual({ operations: [{ name: "operations/op-1" }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/demo/locations/us");
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("cancel_operation handler validates and forwards the request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool("cancel_operation", { name: "operations/op-2", body: {} }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(String(calls[0]?.url)).toBe("https://firebaseml.googleapis.com/v1/operations/op-2:cancel");
  });

  test("delete_operation handler issues a DELETE", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("delete_operation", { name: "operations/op-3" }, client);
    expect(calls[0]?.method).toBe("DELETE");
    expect(String(calls[0]?.url)).toBe("https://firebaseml.googleapis.com/v1/operations/op-3");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_operations");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "operations/x", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "operations/../x" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "operations/x" }).success).toBe(true);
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

  test("package resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-firebaseml-v1-openapi", "test"))).toBe(true);
  });
});
