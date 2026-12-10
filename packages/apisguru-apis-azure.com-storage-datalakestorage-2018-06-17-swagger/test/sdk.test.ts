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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  filesystems: [{ name: "analytics", eTag: "0x8D", lastModified: "Mon, 17 Jun 2019 00:00:00 GMT" }],
};

const PATHS: PathList = {
  paths: [{ name: "data.csv", contentLength: 12, isDirectory: false, permissions: "rw-r--r--" }],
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
  test("listFilesystems sends resource=account, prefix and version header", async () => {
    const { fetch, calls } = mockFetch(() => json(FILESYSTEMS));
    const client = new DataLakeStorageClient({ fetch, accessToken: "token-value" });
    const result = await client.listFilesystems({ prefix: "ana", maxResults: 10 });
    expect(result).toEqual(FILESYSTEMS);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("resource")).toBe("account");
    expect(url.searchParams.get("prefix")).toBe("ana");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(calls[0]?.headers.get("x-ms-version")).toBe("2018-06-17");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listPaths encodes the filesystem and sends recursive", async () => {
    const { fetch, calls } = mockFetch(() => json(PATHS));
    const client = createClient({ fetch });
    const result = await client.listPaths({ filesystem: "analytics", recursive: true });
    expect(result).toEqual(PATHS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/analytics");
    expect(url.searchParams.get("resource")).toBe("filesystem");
    expect(url.searchParams.get("recursive")).toBe("true");
  });

  test("getFilesystemProperties issues HEAD and returns status with headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "x-ms-namespace-enabled": "true" } })
    );
    const client = createClient({ fetch });
    const result = await client.getFilesystemProperties({ filesystem: "analytics" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.status).toBe(200);
    expect(result.headers["x-ms-namespace-enabled"]).toBe("true");
  });

  test("createFilesystem sends PUT with the properties header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = createClient({ fetch });
    const result = await client.createFilesystem({
      filesystem: "analytics",
      properties: "dXNlcj12YWx1ZQ==",
    });
    expect(result.status).toBe(201);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("x-ms-properties")).toBe("dXNlcj12YWx1ZQ==");
  });

  test("readFile returns the raw bytes of a range request", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("hello world", { status: 206, headers: { "Content-Range": "bytes 0-10/11" } })
    );
    const client = createClient({ fetch });
    const result = await client.readFile({
      filesystem: "analytics",
      path: "dir/data.csv",
      range: "bytes=0-10",
    });
    expect(result.status).toBe(206);
    expect(new TextDecoder().decode(result.body)).toBe("hello world");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/analytics/dir/data.csv");
    expect(calls[0]?.headers.get("Range")).toBe("bytes=0-10");
  });

  test("updatePath sends PATCH with action, position and body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    const result = await client.updatePath({
      filesystem: "analytics",
      path: "data.csv",
      action: "append",
      position: 0,
      body: "payload",
    });
    expect(result.status).toBe(202);
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("action")).toBe("append");
    expect(url.searchParams.get("position")).toBe("0");
  });

  test("leasePath posts the lease headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 201, headers: { "x-ms-lease-id": "lease-1" } })
    );
    const client = createClient({ fetch });
    const result = await client.leasePath({
      filesystem: "analytics",
      path: "data.csv",
      leaseAction: "acquire",
      leaseDuration: 30,
      proposedLeaseId: "lease-1",
    });
    expect(result.status).toBe(201);
    expect(result.headers["x-ms-lease-id"]).toBe("lease-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("x-ms-lease-action")).toBe("acquire");
    expect(calls[0]?.headers.get("x-ms-lease-duration")).toBe("30");
  });

  test("deletePath tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.deletePath({ filesystem: "analytics", path: "data.csv" });
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "ServerBusy" } }, 429, { "Retry-After": "0" }) : json(FILESYSTEMS)
    );
    const client = new DataLakeStorageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFilesystems()).resolves.toEqual(FILESYSTEMS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ServerBusy", message: "busy" } }, 503)
    );
    const client = new DataLakeStorageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPaths({ filesystem: "analytics", recursive: false }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServerBusy", message: "busy" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "PathNotFound" } }, 404));
    const client = new DataLakeStorageClient({ fetch, maxRetries: 3 });
    await expect(
      client.getPathProperties({ filesystem: "analytics", path: "missing" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DataLakeStorageClient({ fetch, maxRetries: 0 });
    await expect(client.listFilesystems()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new DataLakeStorageClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    expect(() => client.listPaths({ filesystem: "", recursive: false })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new DataLakeStorageClient().deletePath({ filesystem: "analytics", path: "" })
    ).toThrow("Missing required path parameter: path");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(FILESYSTEMS));
    const client = new DataLakeStorageClient({ fetch, maxRetries: 0 });
    await expect(client.listFilesystems({ date: "a\r\nX-Evil: 1" })).rejects.toThrow(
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
    await expect(
      client.listPaths({ filesystem: "analytics", recursive: true, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain("GET /{filesystem}/{path}");
    expect(keys).toContain("POST /{filesystem}/{path}");
    expect(keys).toContain("PUT /{filesystem}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("filesystem_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FILESYSTEMS));
    const tools = createMcpTools(new DataLakeStorageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "filesystem_list");
    if (!tool) {
      throw new Error("filesystem_list tool missing");
    }
    const result = await tool.handler({ prefix: "ana" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILESYSTEMS));
  });

  test("path_read validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailure" } }, 403));
    const server = createMcpServer(new DataLakeStorageClient({ fetch }));
    const invalid = await server.callTool("path_read", { filesystem: "analytics" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("path_read", {
      filesystem: "analytics",
      path: "data.csv",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("path_get_properties returns status and headers, unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const server = createMcpServer(new DataLakeStorageClient({ fetch }));
    const ok = await server.callTool("path_get_properties", {
      filesystem: "analytics",
      path: "data.csv",
    });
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

  test("path_delete handler deletes and serialises the metadata result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new DataLakeStorageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "path_delete");
    if (!tool) {
      throw new Error("path_delete tool missing");
    }
    const result = await tool.handler({ filesystem: "analytics", path: "old.csv" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { status: number };
    expect(parsed.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
  });
});
