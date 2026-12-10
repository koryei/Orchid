import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, StorageApiError, StorageClient, buildUrl } from "../src/client";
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
): StorageClient {
  return new StorageClient({
    baseUrl: "https://storage.googleapis.com/storage/v1beta2",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

/** Compares the pathname and the sorted query parameters of a URL. */
function expectUrl(actual: string | undefined, expectedPath: string, expectedQuery: Record<string, string>): void {
  expect(actual).toBeDefined();
  const url = new URL(String(actual));
  expect(`${url.origin}${url.pathname}`).toBe(expectedPath);
  expect(Object.fromEntries(url.searchParams.entries())).toEqual(expectedQuery);
}

const BASE = "https://storage.googleapis.com/storage/v1beta2";

describe("StorageClient", () => {
  test("listBuckets issues a bearer-authenticated GET with the project query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { kind: "storage#buckets", items: [] }));
    const client = makeClient(fetch);
    const buckets = await client.listBuckets("my-project", { maxResults: 5 });
    expect(buckets.kind).toBe("storage#buckets");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expectUrl(calls[0]?.url, `${BASE}/b`, { maxResults: "5", project: "my-project" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("insertBucket sends a JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "new-bucket" }));
    const client = makeClient(fetch);
    const bucket = await client.insertBucket("my-project", { name: "new-bucket", location: "US" });
    expect(bucket.name).toBe("new-bucket");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expectUrl(calls[0]?.url, `${BASE}/b`, { project: "my-project" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "new-bucket", location: "US" });
  });

  test("getBucket interpolates the bucket path parameter and omits undefined query values", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "b1" }));
    const client = makeClient(fetch);
    const bucket = await client.getBucket("b1", { ifMetagenerationMatch: undefined, projection: "full" });
    expect(bucket.name).toBe("b1");
    expect(calls[0]?.url).toBe(`${BASE}/b/b1?projection=full`);
  });

  test("deleteBucket tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteBucket("b1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/b/b1`);
  });

  test("patchBucket and updateBucket use PATCH and PUT on the bucket resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "b1" }));
    const client = makeClient(fetch);
    await client.patchBucket("b1", { versioning: { enabled: true } });
    await client.updateBucket("b1", { website: { mainPageSuffix: "index.html" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${BASE}/b/b1`);
    expect(calls[1]?.url).toBe(`${BASE}/b/b1`);
  });

  test("listObjects forwards prefix, delimiter and versions as query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { items: [{ name: "a.txt" }] }));
    const client = makeClient(fetch);
    const objects = await client.listObjects("b1", { prefix: "logs/", delimiter: "/", versions: true });
    expect(objects.items?.[0]?.name).toBe("a.txt");
    expectUrl(calls[0]?.url, `${BASE}/b/b1/o`, { prefix: "logs/", delimiter: "/", versions: "true" });
  });

  test("getObject escapes the object name in the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "dir/file.txt" }));
    const client = makeClient(fetch);
    const object = await client.getObject("b1", "dir/file.txt");
    expect(object.name).toBe("dir/file.txt");
    expect(calls[0]?.url).toBe(`${BASE}/b/b1/o/dir%2Ffile.txt`);
  });

  test("deleteObject accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteObject("b1", "a.txt", { generation: "7" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${BASE}/b/b1/o/a.txt?generation=7`);
  });

  test("composeObject targets the destination bucket and object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "combined" }));
    const client = makeClient(fetch);
    const result = await client.composeObject("b1", "combined", {
      sourceObjects: [{ name: "part-1" }, { name: "part-2" }],
    });
    expect(result.name).toBe("combined");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/b/b1/o/combined/compose`);
  });

  test("copyObject resolves all four path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "dest.txt" }));
    const client = makeClient(fetch);
    await client.copyObject("src-b", "src.txt", "dst-b", "dest.txt", { contentType: "text/plain" });
    expect(calls[0]?.url).toBe(`${BASE}/b/src-b/o/src.txt/copyTo/b/dst-b/o/dest.txt`);
  });

  test("watchAllObjects posts a channel body to the watch endpoint", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "chan-1" }));
    const client = makeClient(fetch);
    const channel = await client.watchAllObjects("b1", {
      id: "chan-1",
      type: "web_hook",
      address: "https://example.com",
    });
    expect(channel.id).toBe("chan-1");
    expect(calls[0]?.url).toBe(`${BASE}/b/b1/o/watch`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      id: "chan-1",
      type: "web_hook",
      address: "https://example.com",
    });
  });

  test("stopChannel posts to /channels/stop", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.stopChannel({ id: "chan-1" });
    expect(calls[0]?.url).toBe(`${BASE}/channels/stop`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ id: "chan-1" });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, { items: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const buckets = await client.listBuckets("p");
    expect(buckets.items).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { name: "b1" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const bucket = await client.getBucket("b1");
    expect(bucket.name).toBe("b1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a StorageApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Not Found" } }));
    const client = makeClient(fetch);
    const caught = await client.getBucket("missing").catch((err: unknown) => err);
    expect(caught instanceof StorageApiError).toBe(true);
    const apiError = caught as StorageApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Not Found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new StorageClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getBucket("b1");
    await client.getBucket("b1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new StorageClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getBucket("b1")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      BASE,
      "/b/{bucket}/acl/{entity}",
      { bucket: "my bucket", entity: "allUsers" },
      { prettyPrint: true, pageToken: undefined }
    );
    expect(url).toBe(`${BASE}/b/my%20bucket/acl/allUsers?prettyPrint=true`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(BASE, "/b/{bucket}", { bucket: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/b")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl(BASE, "/b/{bucket}/o/{object}", { bucket: "b1" })).toThrow(
      "Missing required path parameter: object"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl(BASE, "/b", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("rejects CR/LF inside path parameters", () => {
    expect(() => buildUrl(BASE, "/b/{bucket}", { bucket: "b1\r\nX: 1" })).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("list_buckets forwards project and paging options as query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { items: [{ name: "b1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_buckets", { project: "my-project", maxResults: 2 }, client);
    expect(result).toEqual({ items: [{ name: "b1" }] });
    expectUrl(calls[0]?.url, `${BASE}/b`, { maxResults: "2", project: "my-project" });
  });

  test("get_object strips path parameters from the query string", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "a.txt" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_object", { bucket: "b1", object: "a.txt", generation: "3" }, client);
    expect(result).toEqual({ name: "a.txt" });
    expect(calls[0]?.url).toBe(`${BASE}/b/b1/o/a.txt?generation=3`);
  });

  test("insert_bucket validates and forwards the JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "b2" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "insert_bucket",
      { project: "p", body: { name: "b2", versioning: { enabled: true } } },
      client
    );
    expect(result).toEqual({ name: "b2" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "b2", versioning: { enabled: true } });
  });

  test("copy_object resolves all four path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "dest.txt" }));
    const client = makeClient(fetch);
    await callMcpTool(
      "copy_object",
      {
        sourceBucket: "src-b",
        sourceObject: "src.txt",
        destinationBucket: "dst-b",
        destinationObject: "dest.txt",
        body: {},
      },
      client
    );
    expect(calls[0]?.url).toBe(`${BASE}/b/src-b/o/src.txt/copyTo/b/dst-b/o/dest.txt`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_objects");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ bucket: "b1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ bucket: "b1", maxResults: -1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ bucket: "b1" }).success).toBe(true);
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
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("SDK_ENDPOINTS covers all 34 operations of the specification", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-storage-v1beta2-openapi", "test"))).toBe(
      true
    );
  });
});
