import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { KeepClient, KeepApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): KeepClient {
  return new KeepClient({
    baseUrl: "https://keep.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("KeepClient", () => {
  test("listNotes issues a bearer-authenticated GET carrying query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { notes: [{ name: "notes/n1", title: "Groceries" }] }));
    const client = makeClient(fetch);
    const page = await client.listNotes({ pageSize: 10, filter: "trashed = false" });
    expect(page.notes).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(String(call?.url));
    expect(url.origin).toBe("https://keep.googleapis.com");
    expect(url.pathname).toBe("/v1/notes");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("trashed = false");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createNote sends a JSON body and returns the created note", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "notes/n2", title: "Ideas" }));
    const client = makeClient(fetch);
    const note = await client.createNote({ title: "Ideas", body: { text: { text: "ship it" } } });
    expect(note.name).toBe("notes/n2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://keep.googleapis.com/v1/notes");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ title: "Ideas", body: { text: { text: "ship it" } } });
  });

  test("getNote interpolates the multi-segment resource name and mimeType", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "notes/n3" }));
    const client = makeClient(fetch);
    const note = await client.getNote("notes/n3", { mimeType: "text/plain" });
    expect(note.name).toBe("notes/n3");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/notes/n3");
    expect(url.searchParams.get("mimeType")).toBe("text/plain");
  });

  test("deleteNote tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteNote("notes/n4")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://keep.googleapis.com/v1/notes/n4");
  });

  test("batchCreatePermissions posts to the custom verb path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: [{ name: "notes/n5/permissions/p1" }] }));
    const client = makeClient(fetch);
    const result = await client.batchCreatePermissions("notes/n5", {
      requests: [{ parent: "notes/n5", permission: { role: "WRITER", email: "a@example.com" } }],
    });
    expect(result.permissions).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://keep.googleapis.com/v1/notes/n5/permissions:batchCreate");
  });

  test("batchDeletePermissions accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.batchDeletePermissions("notes/n6", { names: ["notes/n6/permissions/p1"] })).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("https://keep.googleapis.com/v1/notes/n6/permissions:batchDelete");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ names: ["notes/n6/permissions/p1"] });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { notes: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listNotes();
    expect(page.notes).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { notes: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.listNotes();
    expect(calls).toHaveLength(2);
  });

  test("surfaces a KeepApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { message: "Note not found", code: 404 } }));
    const client = makeClient(fetch);
    const err = await client.getNote("notes/missing").catch((caught: unknown) => caught);
    expect(err instanceof KeepApiError).toBe(true);
    const apiError = err as KeepApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Note not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new KeepClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getNote("notes/a");
    await client.getNote("notes/b");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    const client = new KeepClient({ fetch: hangingFetch as typeof globalThis.fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listNotes()).rejects.toThrow("aborted by timeout");
  });
});

describe("buildUrl", () => {
  test("encodes resource names segment by segment and appends query strings", () => {
    const url = buildUrl("https://keep.googleapis.com", "/v1/{name}", { name: "notes/a b" }, { pageSize: 5, pageToken: undefined });
    expect(url).toBe("https://keep.googleapis.com/v1/notes/a%20b?pageSize=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://keep.googleapis.com", "/v1/{name}", { name: "notes/../admin" })).toThrow();
    expect(() => buildUrl("https://keep.googleapis.com", "/v1/{name}", { name: "notes/.." })).toThrow();
  });

  test("rejects backslash and control characters in path parameters", () => {
    expect(() => buildUrl("https://keep.googleapis.com", "/v1/{name}", { name: "notes\\evil" })).toThrow();
    expect(() => buildUrl("https://keep.googleapis.com", "/v1/{name}", { name: "notes/a\r\nX: 1" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/notes")).toThrow();
  });

  test("rejects a missing path parameter", () => {
    expect(() => buildUrl("https://keep.googleapis.com", "/v1/{name}")).toThrow("Missing required path parameter");
  });

  test("never emits raw CR or LF through query values", () => {
    const url = buildUrl("https://keep.googleapis.com", "/v1/notes", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("list_notes handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { notes: [{ name: "notes/n1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_notes", { pageSize: 3 }, client);
    expect(result).toEqual({ notes: [{ name: "notes/n1" }] });
    expect(calls[0]?.url).toBe("https://keep.googleapis.com/v1/notes?pageSize=3");
  });

  test("batch_create_permissions handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { permissions: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "batch_create_permissions",
      { parent: "notes/n1", body: { requests: [{ parent: "notes/n1", permission: { role: "WRITER" } }] } },
      client
    );
    expect(result).toEqual({ permissions: [] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://keep.googleapis.com/v1/notes/n1/permissions:batchCreate");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_note");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "notes/n1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "notes/n1" }).success).toBe(true);
  });

  test("rejects an invalid permission role", () => {
    const tool = MCP_TOOLS_BY_NAME.get("batch_create_permissions");
    const invalid = tool?.inputSchema.safeParse({ parent: "notes/n1", body: { requests: [{ permission: { role: "ADMIN" } }] } });
    const valid = tool?.inputSchema.safeParse({ parent: "notes/n1", body: { requests: [{ permission: { role: "OWNER" } }] } });
    expect(invalid?.success).toBe(false);
    expect(valid?.success).toBe(true);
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-keep-v1-openapi", "test"))).toBe(true);
  });
});
