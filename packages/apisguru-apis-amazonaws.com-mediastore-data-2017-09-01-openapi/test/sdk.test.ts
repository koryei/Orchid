import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MediaStoreApiError,
  MediaStoreDataClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  encodeListPath,
  encodeObjectPath,
  encodePathSegment,
  expandPath,
  resolveSameOrigin,
  sanitizeHeaderValue,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://data.mediastore.us-east-1.amazonaws.com";
const OBJECT = "premium/canada/mlaw.avi";

describe("MediaStoreDataClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new MediaStoreDataClient({ region: "eu-west-1" }).buildUrl("/a/b")).toBe(
      "https://data.mediastore.eu-west-1.amazonaws.com/a/b"
    );
  });

  test("deleteObject issues a DELETE on the encoded object path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new MediaStoreDataClient({ fetch, headers: { Authorization: "AWS4 x" } });

    const res = await client.deleteObject({ path: OBJECT });

    expect(res).toEqual({});
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/premium/canada/mlaw.avi`);
    expect(call.headers.get("Authorization")).toBe("AWS4 x");
    expect(call.body).toBeUndefined();
  });

  test("describeObject issues a HEAD and parses the response headers", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 200,
          headers: {
            ETag: "abc123",
            "Content-Length": "2048",
            "Content-Type": "video/x-msvideo",
            "Last-Modified": "Wed, 21 Oct 2015 07:28:00 GMT",
          },
        })
    );
    const client = new MediaStoreDataClient({ fetch });

    const res = await client.describeObject({ path: OBJECT });

    expect(res.etag).toBe("abc123");
    expect(res.contentLength).toBe(2048);
    expect(res.contentType).toBe("video/x-msvideo");
    expect(res.lastModified).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(callAt(calls, 0).method).toBe("HEAD");
    expect(callAt(calls, 0).url).toBe(`${BASE}/premium/canada/mlaw.avi`);
  });

  test("getObject sends the Range header and returns the body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("binary-bytes", { status: 200, headers: { "Content-Type": "video/x-msvideo" } })
    );
    const client = new MediaStoreDataClient({ fetch });

    const res = await client.getObject({ path: OBJECT, range: "bytes=0-1023" });

    expect(res.body).toBe("binary-bytes");
    expect(res.statusCode).toBe(200);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/premium/canada/mlaw.avi`);
    expect(call.headers.get("Range")).toBe("bytes=0-1023");
  });

  test("putObject PUTs the body with metadata headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ContentSHA256: "a".repeat(64), ETag: "e1", StorageClass: "TEMPORAL" })
    );
    const client = new MediaStoreDataClient({ fetch });

    const res = await client.putObject({
      path: OBJECT,
      body: "hello",
      contentType: "text/plain",
      cacheControl: "max-age=60",
      storageClass: "TEMPORAL",
      uploadAvailability: "STREAMING",
    });

    expect(res.ETag).toBe("e1");
    expect(res.StorageClass).toBe("TEMPORAL");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/premium/canada/mlaw.avi`);
    expect(call.headers.get("Cache-Control")).toBe("max-age=60");
    expect(call.headers.get("x-amz-storage-class")).toBe("TEMPORAL");
    expect(call.headers.get("x-amz-upload-availability")).toBe("STREAMING");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ Body: "hello" });
  });

  test("listItems keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Items: [{ Name: "mlaw.avi", Type: "OBJECT", ContentLength: 10 }],
        NextToken: "tok-2",
      })
    );
    const client = new MediaStoreDataClient({ fetch });

    const res = await client.listItems({ path: "premium/canada", maxResults: 5, nextToken: "t1" });

    expect(res.Items?.[0]?.Name).toBe("mlaw.avi");
    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/?Path=premium%2Fcanada&MaxResults=5&NextToken=t1`);
  });

  test("listItems omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [] }));
    const client = new MediaStoreDataClient({ fetch });

    await client.listItems();

    expect(callAt(calls, 0).url).toBe(`${BASE}/`);
  });

  test("retries on a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Items: [] });
    });
    const client = new MediaStoreDataClient({ fetch, maxRetries: 2 });

    const res = await client.listItems();

    expect(res.Items).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws MediaStoreApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Object not found" }, 404));
    const client = new MediaStoreDataClient({ fetch });

    let caught: unknown;
    try {
      await client.getObject({ path: "missing.txt" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaStoreApiError);
    const apiError = caught as MediaStoreApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("Object not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MediaStoreDataClient({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(client.deleteObject({ path: "a.txt" })).rejects.toBeInstanceOf(MediaStoreApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaStoreDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getObject({ path: "a.txt" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaStoreDataClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeObject({ path: "a.txt" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/a/b")).toBe(`${BASE}/a/b`);
  });

  test("path helpers reject traversal and encode separators", () => {
    expect(encodePathSegment("a b")).toBe("a%20b");
    expect(() => encodePathSegment("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("%2e%2e")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathSegment("")).toThrow(/Empty path parameter/);
    expect(encodeObjectPath("/premium/canada/mlaw.avi/")).toBe("premium/canada/mlaw.avi");
    expect(() => encodeObjectPath("a/../../b")).toThrow(/Unsafe path parameter/);
    expect(() => encodeObjectPath("a b/c")).toThrow(/Unsafe path parameter/);
    expect(() => encodeObjectPath("")).toThrow(/Empty path parameter/);
    expect(encodeListPath("")).toBe("/");
    expect(encodeListPath("/premium/")).toBe("/premium/");
    expect(() => encodeListPath("a/../b")).toThrow(/Unsafe path parameter/);
    expect(expandPath("/{Path}", { Path: "a/b" }, { Path: encodeObjectPath })).toBe("/a/b");
    expect(() => expandPath("/{Path}", {})).toThrow(/Missing required/);
    expect(appendQuery("/", { MaxResults: undefined })).toBe("/");
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
    expect(appendQuery("/x?a=1", { b: true })).toBe("/x?a=1&b=true");
    expect(sanitizeHeaderValue("ok")).toBe("ok");
    expect(() => sanitizeHeaderValue("bad\r\ninjected")).toThrow(/CRLF/);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const expanded = expandPath(
        endpoint.path,
        { Path: OBJECT },
        { Path: encodeObjectPath }
      );
      const url = new URL(client.buildUrl(expanded));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 5 unique operations matching OPERATION_IDS", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(OPERATION_IDS).toHaveLength(5);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(5);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([...OPERATION_IDS]);
    const expected = [
      "DELETE /{Path}",
      "HEAD /{Path}",
      "GET /{Path}",
      "PUT /{Path}",
      "GET /",
    ];
    expect([...keys].sort()).toEqual([...expected].sort());
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const getObject = findTool("GetObject");
    expect(getObject).toBeDefined();
    expect(getObject?.inputSchema.safeParse({}).success).toBe(false);
    expect(getObject?.inputSchema.safeParse({ path: OBJECT }).success).toBe(true);
    expect(getObject?.inputSchema.safeParse({ path: OBJECT, range: "nope" }).success).toBe(false);
    expect(findTool("PutObject")?.inputSchema.safeParse({ path: OBJECT }).success).toBe(false);
    expect(findTool("ListItems")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(false);
    expect(findTool("ListItems")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [{ Name: "x" }] }));
    const client = new MediaStoreDataClient({ fetch });

    const res = await callTool("ListItems", { path: "premium", maxResults: 2 }, client);
    const listed = res as { Items?: Array<{ Name?: string }> };

    expect(listed.Items?.[0]?.Name).toBe("x");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?Path=premium&MaxResults=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaStoreDataClient({ fetch });

    await expect(callTool("PutObject", { path: OBJECT }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
