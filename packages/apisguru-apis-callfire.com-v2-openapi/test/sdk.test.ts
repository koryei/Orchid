import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import {
  ApiError,
  CallfireClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParams, toolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface SpecDocument {
  readonly paths?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}

function specOperationKeys(): string[] {
  const specUrl = new URL(
    "../../../specs/valid/apisguru-apis-callfire.com-v2-openapi.json",
    import.meta.url
  );
  const doc = JSON.parse(fs.readFileSync(specUrl, "utf8")) as SpecDocument;
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
      if (operations[method] !== undefined) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(specOperationKeys());
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CallfireClient", () => {
  test("getAccount issues a GET against /me/account with Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, name: "Orchid" }));
    const client = new CallfireClient({ fetch });
    const result = await client.operations.getAccount();
    expect(result.data).toEqual({ id: 1, name: "Orchid" });
    expect(result.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.callfire.com/v2/me/account");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are substituted and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, name: "batch" }));
    const client = createClient({ fetch });
    await client.call("getCall", { path: { id: 42 }, query: { fields: "id,name" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/calls/42");
    expect(url.searchParams.get("fields")).toBe("id,name");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CallfireClient({ fetch });
    await expect(client.call("getCall", { path: {} })).rejects.toThrow("Missing path parameter: id");
    expect(calls).toHaveLength(0);
  });

  test("path traversal attempts are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CallfireClient({ fetch });
    await expect(client.call("getContact", { path: { id: "../admin" } })).rejects.toThrow(
      "Invalid path parameter: id"
    );
  });

  test("POST bodies are JSON encoded and array query params repeat", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1 }]));
    const client = new CallfireClient({ fetch });
    const recipients = [{ phoneNumber: "12132000384" }];
    await client.call("sendCalls", { body: recipients, query: { id: [1, 2], limit: 10 } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(recipients));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("id")).toEqual(["1", "2"]);
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("basic auth credentials become an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CallfireClient({ fetch, username: "user", password: "secret" });
    await client.call("getCallerIds");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:secret")}`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: 7 })
    );
    const client = new CallfireClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operations.getAccount()).resolves.toMatchObject({ data: { id: 7 } });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CallfireClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operations.getAccount().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new CallfireClient({ fetch, maxRetries: 3 });
    await expect(client.operations.getAccount()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new CallfireClient({ fetch, maxRetries: 0 });
    await expect(client.operations.getAccount()).rejects.toThrow("Malformed JSON response");
  });

  test("non-JSON success payloads are returned as text", async () => {
    const { fetch } = mockFetch(
      () => new Response("audio-bytes", { status: 200, headers: { "Content-Type": "audio/mpeg" } })
    );
    const client = new CallfireClient({ fetch });
    const result = await client.call("getCallRecordingMp3", { path: { id: 5 } });
    expect(result.data).toBe("audio-bytes");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CallfireClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operations.getAccount({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new CallfireClient({ baseUrl: "ftp://example.test" }).buildUrl("/calls")).toThrow(
      "Unsupported protocol"
    );
    const client = new CallfireClient({ headers: { "X-Bad": "a\r\nb" } });
    await expect(client.call("getCallerIds")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are snake_case and path params are extracted", () => {
    expect(toolName("getCallBroadcastStats")).toBe("get_call_broadcast_stats");
    expect(toolName("postTTSCampaignSound")).toBe("post_tts_campaign_sound");
    expect(pathParams("/calls/broadcasts/{id}/start")).toEqual(["id"]);
    expect(pathParams("/media/{id}.{extension}")).toEqual(["id", "extension"]);
  });

  test("get_account handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ id: 1, name: "Orchid" }));
    const tools = createMcpTools(new CallfireClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account");
    if (!tool) {
      throw new Error("get_account tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: 1, name: "Orchid" }));
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new CallfireClient({ fetch }));
    const invalid = await server.callTool("get_call", { path: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_call", { path: { id: 1 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CallfireClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
