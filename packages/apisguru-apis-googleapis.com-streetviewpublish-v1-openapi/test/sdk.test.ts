import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StreetViewPublishClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://streetviewpublish.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(14);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("streetviewpublish.photo.create")).toEqual({
      method: "POST",
      path: "/v1/photo",
      operationId: "streetviewpublish.photo.create",
    });
    expect(byId.get("streetviewpublish.photo.get")?.method).toBe("GET");
    expect(byId.get("streetviewpublish.photos.batchGet")?.path).toBe("/v1/photos:batchGet");
    expect(byId.get("streetviewpublish.photoSequence.delete")?.path).toBe(
      "/v1/photoSequence/{sequenceId}"
    );
  });
});

describe("StreetViewPublishClient", () => {
  test("getPhoto calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ photoId: { id: "abc" } }));
    const client = new StreetViewPublishClient({ fetch });
    const photo = await client.getPhoto("abc");
    expect(photo).toEqual({ photoId: { id: "abc" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/photo/abc`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ photos: [] }));
    const client = createClient({ fetch });
    await client.call("streetviewpublish.photo.get", {
      path: { photoId: "CAoSLEFGMVFpcE1" },
      query: { languageCode: "en-US", view: "BASIC", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/photo/CAoSLEFGMVFpcE1");
    expect(url.searchParams.get("languageCode")).toBe("en-US");
    expect(url.searchParams.get("view")).toBe("BASIC");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ uploadUrl: "https://upload.test/1" }));
    const client = new StreetViewPublishClient({ fetch, accessToken: "test-token" });
    await client.startPhotoUpload({});
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/photo:startUpload`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({});
  });

  test("updatePhoto sends PUT with the id path parameter and update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ shareLink: "https://maps.test/p/1" }));
    const client = new StreetViewPublishClient({ fetch });
    await client.updatePhoto("abc", { pose: { heading: 90 } }, { query: { updateMask: "pose.heading" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/v1/photo/abc");
    expect(url.searchParams.get("updateMask")).toBe("pose.heading");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ pose: { heading: 90 } });
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new StreetViewPublishClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("streetviewpublish.photo.get", { path: { photoId: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("streetviewpublish.photo.get", { path: { photoId: "a/b" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("streetviewpublish.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/photo/{photoId}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and resolves custom base paths", () => {
    expect(() => new StreetViewPublishClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/photos")).toThrow(
      "Unsupported protocol"
    );
    expect(new StreetViewPublishClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/photos").toString()).toBe(
      "https://example.test/api/v1/photos"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new StreetViewPublishClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPhoto("abc")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new StreetViewPublishClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPhoto("abc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new StreetViewPublishClient({ fetch, maxRetries: 3 });
    await expect(client.getPhoto("abc")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new StreetViewPublishClient({ fetch, maxRetries: 0 });
    await expect(client.getPhoto("abc")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new StreetViewPublishClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getPhoto("abc")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new StreetViewPublishClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getPhoto("abc")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new StreetViewPublishClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPhoto("abc", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(toolNameFor("streetviewpublish.photos.batchGet")).toBe("photos_batch_get");
    expect(toolNameFor("streetviewpublish.photoSequence.startUpload")).toBe("photo_sequence_start_upload");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ photoId: { id: "abc" }, viewCount: "3" }));
    const tools = createMcpTools(new StreetViewPublishClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "streetviewpublish.photo.get");
    if (!tool) {
      throw new Error("photo get tool missing");
    }
    const result = await tool.handler({ path: { photoId: "abc" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"photoId\":{\"id\":\"abc\"},\"viewCount\":\"3\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/photo/abc`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new StreetViewPublishClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("streetviewpublish.photo.get");
    const invalid = await server.callTool(name, { path: { photoId: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { photoId: "abc" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("batch tools accept repeated query ids and JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const server = createMcpServer(new StreetViewPublishClient({ fetch }));
    const get = await server.callTool(toolNameFor("streetviewpublish.photos.batchGet"), {
      query: { photoIds: ["a", "b"], view: "BASIC" },
    });
    expect(get.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/photos:batchGet");
    expect(url.searchParams.getAll("photoIds")).toEqual(["a", "b"]);
    const remove = await server.callTool(toolNameFor("streetviewpublish.photos.batchDelete"), {
      body: { photoIds: ["a"] },
    });
    expect(remove.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ photoIds: ["a"] });
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new StreetViewPublishClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-streetviewpublish-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
