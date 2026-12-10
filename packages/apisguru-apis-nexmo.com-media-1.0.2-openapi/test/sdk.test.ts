import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MediaClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  ListMediaItemsInput,
  MCP_TOOLS,
  MediaIdInput,
  UpdateMediaItemInput,
  createDeleteMediaItemTool,
  createListMediaItemsTool,
  createRetrieveMediaItemTool,
  createUpdateMediaItemTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: BodyInit | null | undefined;
}

const MEDIA_ITEM = {
  account_id: "abcd1234",
  etag: "aaaaaaaabbbbccccdddd0123456789ab",
  id: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab",
  max_downloads_allowed: 0,
  media_size: 1234567,
  metadata_primary: "foo,bar",
  metadata_secondary: "123",
  mime_type: "audio/vnd.wave",
  original_file_name: "test.wav",
  public: false,
  store_id: "s3",
  time_created: "2020-01-01T14:00:00.000Z",
  time_last_updated: "2020-01-01T14:00:00.000Z",
  times_downloaded: 1,
};

const LIST_RESPONSE = {
  _embedded: { media: [MEDIA_ITEM] },
  _links: {
    first: { href: "/v3/media?page_size=20&order=descending" },
    last: { href: "/v3/media?page_size=20&order=descending" },
    self: { href: "/v3/media?page_size=20&order=descending" },
  },
  count: 1,
  page_index: 0,
  page_size: 20,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET", body: init?.body });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all four OpenAPI operations", () => {
    const expected = [
      "GET /",
      "DELETE /:id",
      "GET /:id/info",
      "PUT /:id/info",
    ];
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()).toEqual([...expected].sort());
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual([...expected].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("list_media_items")?.path).toBe("/");
    expect(findTool("delete_media_item")?.method).toBe("DELETE");
  });
});

describe("MediaClient", () => {
  test("lists media items with filters translated into query params", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key", apiSecret: "secret" });
    const result = await client.listMediaItems({
      order: "ascending",
      page_index: 1,
      page_size: 50,
      start_time: "2020-01-01T14:00:00.000Z",
      end_time: "2020-02-01T14:00:00.000Z",
    });

    expect(result.count).toBe(1);
    expect(result._embedded?.media?.[0]?.id).toBe(MEDIA_ITEM.id);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nexmo.com");
    expect(url.pathname).toBe("/v3/media/");
    expect(url.searchParams.get("order")).toBe("ascending");
    expect(url.searchParams.get("page_index")).toBe("1");
    expect(url.searchParams.get("page_size")).toBe("50");
    expect(url.searchParams.get("start_time")).toBe("2020-01-01T14:00:00.000Z");
    expect(url.searchParams.get("end_time")).toBe("2020-02-01T14:00:00.000Z");
    expect(url.searchParams.get("api_key")).toBe("key");
    expect(url.searchParams.get("api_secret")).toBe("secret");
  });

  test("retrieves a media item by id with encoded path segment", async () => {
    const mock = makeFetch([jsonResponse(MEDIA_ITEM)]);
    const client = new MediaClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/media" });
    const item = await client.retrieveMediaItem("a b/c");

    expect(item.mime_type).toBe("audio/vnd.wave");
    expect(item.times_downloaded).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toBe("https://example.test/v3/media/a%20b%2Fc/info");
  });

  test("deletes a media item and tolerates an empty 204 body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteMediaItem("abc-123");

    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url).toBe("https://api.nexmo.com/v3/media/abc-123");
  });

  test("updates a media item sending multipart form fields", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "jwt-token" });
    await client.updateMediaItem("abc-123", {
      title: "Very important recording",
      max_downloads_allowed: 100,
      public: true,
      mime_type: "audio/vnd.wave",
      metadata_primary: "foo,bar",
      metadata_secondary: "123",
      description: "This is a very important recording. Do not delete.",
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url).toBe("https://api.nexmo.com/v3/media/abc-123/info");
    expect(call?.body).toBeInstanceOf(FormData);
    const form = call?.body instanceof FormData ? call.body : new FormData();
    expect(form.get("title")).toBe("Very important recording");
    expect(form.get("max_downloads_allowed")).toBe("100");
    expect(form.get("public")).toBe("true");
    expect(form.get("mime_type")).toBe("audio/vnd.wave");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(MEDIA_ITEM),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const item = await client.retrieveMediaItem("abc-123");

    expect(item.id).toBe(MEDIA_ITEM.id);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(MEDIA_ITEM),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const item = await client.retrieveMediaItem("abc-123");

    expect(item.account_id).toBe("abcd1234");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.retrieveMediaItem("missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.retrieveMediaItem("abc-123")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty media id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(MEDIA_ITEM)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.retrieveMediaItem("")).rejects.toThrow("id is required");
    await expect(client.deleteMediaItem("  ")).rejects.toThrow("id is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection and non-http base urls", async () => {
    const mock = makeFetch([jsonResponse(MEDIA_ITEM)]);
    const injected = createClient({
      fetch: mock.fetch,
      headers: { "X-Test": "value\r\nX-Injected: 1" },
    });
    await expect(injected.retrieveMediaItem("abc-123")).rejects.toThrow("Invalid CRLF");

    const unsafe = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(unsafe.retrieveMediaItem("abc-123")).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("list_media_items handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESPONSE)]);
    const tool = createListMediaItemsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ order: "descending", page_size: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.page_size).toBe(20);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("page_size")).toBe("10");
    expect(url.searchParams.get("order")).toBe("descending");
  });

  test("retrieve_media_item handler returns the media item", async () => {
    const mock = makeFetch([jsonResponse(MEDIA_ITEM)]);
    const tool = createRetrieveMediaItemTool({ fetch: mock.fetch });
    const result = await tool.handler({ id: "abc-123" });

    expect(result.original_file_name).toBe("test.wav");
    expect(mock.calls[0]?.url).toBe("https://api.nexmo.com/v3/media/abc-123/info");
  });

  test("delete_media_item handler issues a DELETE request", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createDeleteMediaItemTool({ fetch: mock.fetch });
    const result = await tool.handler({ id: "abc-123" });

    expect(result).toEqual({ deleted: "abc-123" });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("update_media_item handler sends only provided fields", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createUpdateMediaItemTool({ fetch: mock.fetch });
    const result = await tool.handler({ id: "abc-123", title: "Renamed" });

    expect(result).toEqual({ updated: "abc-123" });
    const body = mock.calls[0]?.body;
    const form = body instanceof FormData ? body : new FormData();
    expect(form.get("title")).toBe("Renamed");
    expect(form.get("description")).toBeNull();
  });

  test("schemas reject invalid payloads", () => {
    expect(MediaIdInput.safeParse({ id: "" }).success).toBe(false);
    expect(MediaIdInput.safeParse({ id: "abc", unexpected: true }).success).toBe(false);
    expect(ListMediaItemsInput.safeParse({ order: "sideways" }).success).toBe(false);
    expect(ListMediaItemsInput.safeParse({ page_size: -1 }).success).toBe(false);
    expect(UpdateMediaItemInput.safeParse({ id: "abc", public: "yes" }).success).toBe(false);
    expect(UpdateMediaItemInput.safeParse({ id: "abc", public: true }).success).toBe(true);
  });
});
