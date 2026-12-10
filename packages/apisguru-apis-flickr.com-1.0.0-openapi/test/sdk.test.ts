import { describe, expect, test } from "bun:test";
import { ApiError, FlickrClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("GET /rest?method=flickr.photos.search");
    expect(keys).toContain("POST /upload");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FlickrClient", () => {
  test("getPhotoByID targets the REST method path and forwards api_key", async () => {
    const { fetch, calls } = mockFetch(() => json({ stat: "ok", photo: { id: "42" } }));
    const client = new FlickrClient({ fetch, apiKey: "client-key" });
    const result = await client.getPhotoByID({ photo_id: "42" });
    expect(result.photo?.id).toBe("42");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.flickr.com");
    expect(url.pathname).toBe("/services/rest");
    expect(url.searchParams.get("method")).toBe("flickr.photos.getInfo");
    expect(url.searchParams.get("photo_id")).toBe("42");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMediaBySearch serialises every optional filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ page: 1, pages: 1, perpage: 2, total: 0, photos: [] }));
    const client = createClient({ fetch, apiKey: "k" });
    const page = await client.getMediaBySearch({
      tags: "sunset,beach",
      safe_search: 1,
      is_commons: true,
      radius: 5,
      page: 2,
      per_page: 10,
    });
    expect(page.page).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("method")).toBe("flickr.photos.search");
    expect(url.searchParams.get("tags")).toBe("sunset,beach");
    expect(url.searchParams.get("safe_search")).toBe("1");
    expect(url.searchParams.get("is_commons")).toBe("true");
    expect(url.searchParams.get("radius")).toBe("5");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("10");
  });

  test("getAlbumByID returns album photos and per-call key overrides the client key", async () => {
    const { fetch, calls } = mockFetch(() => json({ photoset: [{ id: "7" }] }));
    const client = new FlickrClient({ fetch, apiKey: "client-key", baseUrl: "https://example.test/api/" });
    const album = await client.getAlbumByID({ photoset_id: "7215", api_key: "call-key" });
    expect(album.photoset).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/rest");
    expect(url.searchParams.get("api_key")).toBe("call-key");
    expect(url.searchParams.get("photoset_id")).toBe("7215");
  });

  test("getAccessToken sends the full OAuth query", async () => {
    const { fetch, calls } = mockFetch(() => json({ oauth_token: "t", oauth_token_secret: "s" }));
    const client = new FlickrClient({ fetch });
    const token = await client.getAccessToken({
      oauth_consumer_key: "ck",
      oauth_nonce: "n",
      oauth_timestamp: "1700000000",
      oauth_signature_method: "HMAC-SHA1",
      oauth_version: "1.0",
      oauth_signature: "sig",
      oauth_verifier: "v",
      oauth_token: "tok",
    });
    expect(token.oauth_token).toBe("t");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/services/oauth/access_token");
    expect(url.searchParams.get("oauth_signature_method")).toBe("HMAC-SHA1");
    expect(url.searchParams.get("oauth_verifier")).toBe("v");
  });

  test("uploadPhoto posts multipart form data without a JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ stat: "ok", photo_id: "99" }));
    const client = new FlickrClient({ fetch, apiKey: "k" });
    const result = await client.uploadPhoto({
      photo: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }),
      title: "Hello",
      tags: "a,b",
      is_public: "1",
    });
    expect(result.photo_id).toBe("99");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    const form = calls[0]?.body as FormData;
    expect(form.get("api_key")).toBe("k");
    expect(form.get("title")).toBe("Hello");
    expect(form.get("is_public")).toBe("1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ stat: "ok" })
    );
    const client = new FlickrClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getLicenseByID();
    expect(result.stat).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ stat: "fail", message: "down" }, 503));
    const client = new FlickrClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPersonByID({ user_id: "123@N01" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ stat: "fail", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ stat: "fail", code: 100 }, 401));
    const client = new FlickrClient({ fetch, maxRetries: 3 });
    await expect(client.getGroupByID({ group_id: "123@N01" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FlickrClient({ fetch, maxRetries: 0 });
    await expect(client.echo({ echo: "hi" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FlickrClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPhotoSizesByID({ photo_id: "1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and keeps protocol-relative paths on the origin", () => {
    const insecure = new FlickrClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/rest?method=flickr.test.echo")).toThrow("Unsupported protocol");

    const client = new FlickrClient({ baseUrl: "https://example.test" });
    const resolved = client.buildUrl("//evil.test/rest");
    expect(resolved.origin).toBe("https://example.test");
    expect(resolved.host).toBe("example.test");

    const traversal = client.buildUrl("/../../evil.test/rest");
    expect(traversal.origin).toBe("https://example.test");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new FlickrClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getLicenseByID()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(25);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(25);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_photo_info handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ stat: "ok", photo: { id: "5" } }));
    const tools = createMcpTools(new FlickrClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "get_photo_info");
    if (!tool) {
      throw new Error("get_photo_info tool missing");
    }
    const result = await tool.handler({ photo_id: "5" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"stat":"ok","photo":{"id":"5"}}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("photo_id")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ stat: "fail", message: "bad key" }, 401));
    const server = createMcpServer(new FlickrClient({ fetch }));
    const invalid = await server.callTool("search_photos", { page: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_photos", { text: "cats" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new FlickrClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
    expect(server.name).toBe("apisguru-apis-flickr.com-1.0.0-openapi");
  });
});
