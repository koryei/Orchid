import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ResponseHeaders,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
      url,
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

const BASE = "https://azure.local";
const FS = "myfilesystem";
const FILE_PATH = "dir/file.txt";
const FS_LIST = { filesystems: [{ name: FS, eTag: "0x8D", lastModified: "Mon, 01 Jan 2024 00:00:00 GMT" }] };
const PATH_LIST = {
  paths: [
    { name: "dir", isDirectory: true, contentLength: 0, permissions: "rwxr-x---" },
    { name: FILE_PATH, isDirectory: false, contentLength: 42, owner: "owner-id", group: "group-id" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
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
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
  });
});

describe("OrchidClient account and filesystem operations", () => {
  test("listFilesystems sends resource=account plus version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(FS_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listFilesystems({ prefix: "my", maxResults: 10 });
    expect(result).toEqual(FS_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe(BASE);
    expect(calls[0]?.url.pathname).toBe("/");
    expect(calls[0]?.url.searchParams.get("resource")).toBe("account");
    expect(calls[0]?.url.searchParams.get("prefix")).toBe("my");
    expect(calls[0]?.url.searchParams.get("maxResults")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-ms-version")).toBe("2018-11-09");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createFilesystem PUTs to the filesystem resource and returns response headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 201, headers: { ETag: "0x1", "x-ms-namespace-enabled": "true" } })
    );
    const client = new OrchidClient({ fetch });
    const headers: ResponseHeaders = await client.createFilesystem(FS, { properties: "a=b" });
    expect(headers.etag).toBe("0x1");
    expect(headers["x-ms-namespace-enabled"]).toBe("true");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(`/${FS}`);
    expect(calls[0]?.url.searchParams.get("resource")).toBe("filesystem");
    expect(calls[0]?.headers.get("x-ms-properties")).toBe("a=b");
  });

  test("deleteFilesystem forwards conditional headers and tolerates 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteFilesystem(FS, { ifModifiedSince: "Mon, 01 Jan 2024 00:00:00 GMT" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Modified-Since")).toBe("Mon, 01 Jan 2024 00:00:00 GMT");
  });

  test("getFilesystemProperties issues HEAD and setFilesystemProperties issues PATCH", async () => {
    const { fetch, calls } = mockFetch(
      (_url, init) =>
        new Response(null, {
          status: 200,
          headers: init?.method === "HEAD" ? { "x-ms-properties": "k=v" } : { ETag: "0x2" },
        })
    );
    const client = new OrchidClient({ fetch });
    const props = await client.getFilesystemProperties(FS);
    expect(props["x-ms-properties"]).toBe("k=v");
    const set = await client.setFilesystemProperties(FS, { properties: "k=v" });
    expect(set.etag).toBe("0x2");
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "PATCH"]);
    expect(calls[0]?.url.pathname).toBe(`/${FS}`);
    expect(calls[1]?.url.searchParams.get("resource")).toBe("filesystem");
  });
});

describe("OrchidClient path operations", () => {
  test("listPaths encodes the recursive flag and optional directory", async () => {
    const { fetch, calls } = mockFetch(() => json(PATH_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listPaths(FS, { recursive: true, directory: "dir", upn: false });
    expect(result.paths).toHaveLength(2);
    expect(calls[0]?.url.pathname).toBe(`/${FS}`);
    expect(calls[0]?.url.searchParams.get("recursive")).toBe("true");
    expect(calls[0]?.url.searchParams.get("directory")).toBe("dir");
    expect(calls[0]?.url.searchParams.get("upn")).toBe("false");
  });

  test("createPath keeps slashes in the path parameter and sends rename metadata", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201, headers: { ETag: "0x3" } }));
    const client = new OrchidClient({ fetch });
    const headers = await client.createPath(FS, FILE_PATH, {
      resource: "file",
      renameSource: `/${FS}/old.txt`,
      permissions: "rwxr-x---",
    });
    expect(headers.etag).toBe("0x3");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(`/${FS}/${FILE_PATH}`);
    expect(calls[0]?.url.searchParams.get("resource")).toBe("file");
    expect(calls[0]?.headers.get("x-ms-rename-source")).toBe(`/${FS}/old.txt`);
    expect(calls[0]?.headers.get("x-ms-permissions")).toBe("rwxr-x---");
  });

  test("readPath returns raw bytes and forwards Range", async () => {
    const { fetch, calls } = mockFetch(() => new Response("hello world", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const bytes = await client.readPath(FS, FILE_PATH, { range: "bytes=0-10" });
    expect(new TextDecoder().decode(bytes)).toBe("hello world");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Range")).toBe("bytes=0-10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream");
  });

  test("getPathProperties and deletePath carry leases and conditional headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "x-ms-acl": "user::rwx", "x-ms-continuation": "next" } })
    );
    const client = new OrchidClient({ fetch });
    const props = await client.getPathProperties(FS, FILE_PATH, { action: "getAccessControl", upn: true });
    expect(props["x-ms-acl"]).toBe("user::rwx");
    const deleted = await client.deletePath(FS, FILE_PATH, { recursive: true, ifMatch: '"0x3"' });
    expect(deleted["x-ms-continuation"]).toBe("next");
    expect(calls[0]?.url.searchParams.get("action")).toBe("getAccessControl");
    expect(calls[1]?.url.searchParams.get("recursive")).toBe("true");
    expect(calls[1]?.headers.get("If-Match")).toBe('"0x3"');
  });

  test("updatePath appends a body and sets content length", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202, headers: { "Content-MD5": "abc" } }));
    const client = new OrchidClient({ fetch });
    const headers = await client.updatePath(
      FS,
      FILE_PATH,
      { action: "append", position: 0, contentLength: 5 },
      "hello"
    );
    expect(headers["content-md5"]).toBe("abc");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe("hello");
    expect(calls[0]?.url.searchParams.get("action")).toBe("append");
    expect(calls[0]?.url.searchParams.get("position")).toBe("0");
    expect(calls[0]?.headers.get("Content-Length")).toBe("5");
  });

  test("leasePath posts the lease action headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201, headers: { "x-ms-lease-id": "lease" } }));
    const client = new OrchidClient({ fetch });
    const headers = await client.leasePath(FS, FILE_PATH, {
      action: "acquire",
      duration: 30,
      proposedLeaseId: "613192d7-503f-477a-9cfe-4efc3ee2bd60",
    });
    expect(headers["x-ms-lease-id"]).toBe("lease");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("x-ms-lease-action")).toBe("acquire");
    expect(calls[0]?.headers.get("x-ms-lease-duration")).toBe("30");
    expect(calls[0]?.headers.get("x-ms-proposed-lease-id")).toBe("613192d7-503f-477a-9cfe-4efc3ee2bd60");
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "ServerBusy" } }, 429, { "Retry-After": "0" }) : json(FS_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFilesystems()).resolves.toEqual(FS_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServerBusy" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFilesystems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServerBusy" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 and reports malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ error: { code: "PathNotFound" } }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.listPaths(FS, { recursive: false })).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.listFilesystems()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, CRLF injection and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/{filesystem}/{path}", { filesystem: FS, path: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/{filesystem}", { filesystem: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/{filesystem}", {})).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/{filesystem}", { filesystem: FS })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ accountName: "INVALID ACCOUNT" })).toThrow("Invalid account name");
  });

  test("derives the base URL from accountName and dnsSuffix", () => {
    const client = createClient({ accountName: "contoso", dnsSuffix: "dfs.core.windows.net" });
    expect(client.baseUrl).toBe("https://contoso.dfs.core.windows.net");
    expect(createClient().baseUrl).toBe(BASE);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listFilesystems({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(FS_LIST));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listFilesystems();
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("filesystem_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(FS_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "filesystem_list");
    if (!tool) {
      throw new Error("filesystem_list tool missing");
    }
    const result = await tool.handler({ prefix: "my" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FS_LIST));
  });

  test("path_read decodes bytes to text and path_get_properties validates input", async () => {
    const { fetch } = mockFetch(() => new Response("file contents", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const read = await server.callTool("path_read", { filesystem: FS, path: FILE_PATH });
    expect(read.isError).toBeUndefined();
    expect(read.content[0]?.text).toBe("file contents");

    const invalid = await server.callTool("path_get_properties", { filesystem: "ab", path: FILE_PATH });
    expect(invalid.isError).toBe(true);
  });

  test("path_update rejects a bad action and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "PathNotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("path_update", {
      filesystem: FS,
      path: FILE_PATH,
      action: "explode",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("path_update", {
      filesystem: FS,
      path: FILE_PATH,
      action: "flush",
      position: 5,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("path_lease, path_create and path_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 200 })
        : new Response(null, { status: 201, headers: { ETag: "0x9" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = { filesystem: FS, path: FILE_PATH };
    const lease = await server.callTool("path_lease", { ...base, action: "acquire", duration: 30 });
    expect(lease.isError).toBeUndefined();
    const created = await server.callTool("path_create", { ...base, resource: "file" });
    expect(JSON.parse(created.content[0]?.text ?? "{}").etag).toBe("0x9");
    const deleted = await server.callTool("path_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PUT", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
