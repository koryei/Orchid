import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataLakeStorageClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FilesystemList,
  type PathList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const FILESYSTEMS: FilesystemList = {
  filesystems: [{ name: "demo", eTag: "0x8D9", lastModified: "2019-10-31T00:00:00Z" }],
};

const PATHS: PathList = {
  paths: [
    { name: "data/file.txt", isDirectory: false, contentLength: 12 },
    { name: "data/sub", isDirectory: true },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /",
      "DELETE /{filesystem}",
      "GET /{filesystem}",
      "HEAD /{filesystem}",
      "PATCH /{filesystem}",
      "PUT /{filesystem}",
      "DELETE /{filesystem}/{path}",
      "GET /{filesystem}/{path}",
      "HEAD /{filesystem}/{path}",
      "PATCH /{filesystem}/{path}",
      "POST /{filesystem}/{path}",
      "PUT /{filesystem}/{path}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("DataLakeStorageClient", () => {
  test("filesystemList sends resource, prefix and x-ms-version", async () => {
    const { fetch, calls } = mockFetch(() => json(FILESYSTEMS));
    const client = new DataLakeStorageClient({ fetch, accessToken: "token-value" });
    const result = await client.filesystemList({ resource: "account", prefix: "demo" });
    expect(result).toEqual(FILESYSTEMS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("resource")).toBe("account");
    expect(url.searchParams.get("prefix")).toBe("demo");
    expect(calls[0]?.headers.get("x-ms-version")).toBe("2019-10-31");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("pathList requires recursive and forwards directory/upn", async () => {
    const { fetch, calls } = mockFetch(() => json(PATHS));
    const client = new DataLakeStorageClient({ fetch });
    const result = await client.pathList({ filesystem: "demo", recursive: true, upn: false });
    expect(result.paths).toHaveLength(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/demo");
    expect(url.searchParams.get("resource")).toBe("filesystem");
    expect(url.searchParams.get("recursive")).toBe("true");
    expect(url.searchParams.get("upn")).toBe("false");
  });

  test("filesystemGetProperties issues HEAD and exposes headers", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 200,
          headers: { ETag: "0x8D9", "x-ms-namespace-enabled": "true" },
        })
    );
    const client = createClient({ fetch });
    const result = await client.filesystemGetProperties({ filesystem: "demo" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.status).toBe(200);
    expect(result.headers["etag"]).toBe("0x8D9");
    expect(result.headers["x-ms-namespace-enabled"]).toBe("true");
  });

  test("filesystemCreate and filesystemSetProperties send PUT and PATCH", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new DataLakeStorageClient({ fetch });
    await client.filesystemCreate({ filesystem: "demo", properties: "owner=a2V2aW4=" });
    await client.filesystemSetProperties({
      filesystem: "demo",
      ifModifiedSince: "Wed, 21 Oct 2015 07:28:00 GMT",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("x-ms-properties")).toBe("owner=a2V2aW4=");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("If-Modified-Since")).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
  });

  test("filesystemDelete sends DELETE with conditional headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new DataLakeStorageClient({ fetch });
    await client.filesystemDelete({
      filesystem: "demo",
      ifUnmodifiedSince: "Wed, 21 Oct 2015 07:28:00 GMT",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/demo");
    expect(calls[0]?.headers.get("If-Unmodified-Since")).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
  });

  test("pathCreate encodes nested path segments and forwards rename headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new DataLakeStorageClient({ fetch });
    const result = await client.pathCreate({
      filesystem: "demo",
      path: "/data/my file.txt",
      resource: "file",
      renameSource: "/demo/old.txt",
      permissions: "rwxr-x---",
    });
    expect(result.status).toBe(201);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/demo/data/my%20file.txt");
    expect(url.searchParams.get("resource")).toBe("file");
    expect(calls[0]?.headers.get("x-ms-rename-source")).toBe("/demo/old.txt");
    expect(calls[0]?.headers.get("x-ms-permissions")).toBe("rwxr-x---");
  });

  test("pathUpdate appends a body and sets Content-Length", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new DataLakeStorageClient({ fetch });
    const result = await client.pathUpdate({
      filesystem: "demo",
      path: "data/file.txt",
      action: "append",
      position: 0,
      contentLength: 5,
      body: "hello",
    });
    expect(result.status).toBe(202);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe("hello");
    expect(calls[0]?.headers.get("Content-Length")).toBe("5");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("action")).toBe("append");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("position")).toBe("0");
  });

  test("pathRead returns raw bytes with response headers", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("payload", {
          status: 206,
          headers: { "Content-Range": "bytes 0-6/7", "Content-Type": "text/plain" },
        })
    );
    const client = new DataLakeStorageClient({ fetch });
    const result = await client.pathRead({
      filesystem: "demo",
      path: "data/file.txt",
      range: "bytes=0-6",
      rangeGetContentMd5: true,
    });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Range")).toBe("bytes=0-6");
    expect(calls[0]?.headers.get("x-ms-range-get-content-md5")).toBe("true");
    expect(result.status).toBe(206);
    expect(result.headers["content-range"]).toBe("bytes 0-6/7");
    expect(new TextDecoder().decode(result.content)).toBe("payload");
  });

  test("pathGetProperties forwards action, upn and lease id", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "x-ms-acl": "user::rwx" } })
    );
    const client = new DataLakeStorageClient({ fetch });
    const result = await client.pathGetProperties({
      filesystem: "demo",
      path: "data",
      action: "getAccessControl",
      upn: true,
      leaseId: "lease-1",
    });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.headers.get("x-ms-lease-id")).toBe("lease-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("action")).toBe("getAccessControl");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("upn")).toBe("true");
    expect(result.headers["x-ms-acl"]).toBe("user::rwx");
  });

  test("pathLease posts the lease action headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 201, headers: { "x-ms-lease-id": "abc" } })
    );
    const client = new DataLakeStorageClient({ fetch });
    const result = await client.pathLease({
      filesystem: "demo",
      path: "data/file.txt",
      leaseAction: "acquire",
      leaseDuration: 60,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("x-ms-lease-action")).toBe("acquire");
    expect(calls[0]?.headers.get("x-ms-lease-duration")).toBe("60");
    expect(result.status).toBe(201);
    expect(result.headers["x-ms-lease-id"]).toBe("abc");
  });

  test("pathDelete sends recursive and continuation parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new DataLakeStorageClient({ fetch });
    await client.pathDelete({
      filesystem: "demo",
      path: "data",
      recursive: true,
      continuation: "tok",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("recursive")).toBe("true");
    expect(url.searchParams.get("continuation")).toBe("tok");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "ServerBusy" } }, 429, { "Retry-After": "0" })
        : json(FILESYSTEMS)
    );
    const client = new DataLakeStorageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.filesystemList({ resource: "account" });
    expect(result).toEqual(FILESYSTEMS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ServerBusy", message: "busy" } }, 503)
    );
    const client = new DataLakeStorageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .pathList({ filesystem: "demo", recursive: false })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServerBusy", message: "busy" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "FilesystemNotFound" } }, 404));
    const client = new DataLakeStorageClient({ fetch, maxRetries: 3 });
    await expect(client.filesystemGetProperties({ filesystem: "demo" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DataLakeStorageClient({ fetch, maxRetries: 0 });
    await expect(client.filesystemList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new DataLakeStorageClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    expect(() => client.pathRead({ filesystem: "demo", path: "/" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.filesystemGetProperties({ filesystem: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(FILESYSTEMS));
    const client = new DataLakeStorageClient({ fetch, maxRetries: 0 });
    await expect(client.filesystemList({ xMsDate: "a\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DataLakeStorageClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.filesystemList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain("GET /");
    expect(keys).toContain("PATCH /{filesystem}/{path}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PATHS));
    const tools = createMcpTools(new DataLakeStorageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "path_list");
    if (!tool) {
      throw new Error("path_list tool missing");
    }
    const result = await tool.handler({ filesystem: "demo", recursive: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PATHS));
  });

  test("path_read validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailure" } }, 403));
    const server = createMcpServer(new DataLakeStorageClient({ fetch }));
    const invalid = await server.callTool("path_read", { filesystem: "demo" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("path_read", {
      filesystem: "demo",
      path: "data/file.txt",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("filesystem_get_properties returns status and headers, unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const server = createMcpServer(new DataLakeStorageClient({ fetch }));
    const ok = await server.callTool("filesystem_get_properties", { filesystem: "demo" });
    expect(ok.isError).toBeUndefined();
    const parsed = JSON.parse(ok.content[0]?.text ?? "{}") as {
      status: number;
      headers: Record<string, string>;
    };
    expect(parsed.status).toBe(200);
    expect(parsed.headers["etag"]).toBe("abc");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  test("path_delete handler serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new DataLakeStorageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "path_delete");
    if (!tool) {
      throw new Error("path_delete tool missing");
    }
    const result = await tool.handler({ filesystem: "demo", path: "data/file.txt" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
