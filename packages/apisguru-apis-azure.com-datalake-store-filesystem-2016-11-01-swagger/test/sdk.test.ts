import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FileStatusResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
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

const FILE_STATUS: FileStatusResult = {
  fileStatus: {
    accessTime: 1,
    aclBit: false,
    blockSize: 1,
    group: "test_group",
    length: 12,
    modificationTime: 2,
    msExpirationTime: 0,
    owner: "test_owner",
    pathSuffix: "report.csv",
    permission: "rwx",
    type: "FILE",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(22);
    expect(keys).toContain("POST /WebHdfsExt/{path}");
    expect(keys).toContain("PUT /WebHdfsExt/{path}");
    expect(keys).toContain("GET /webhdfs/v1/{path}");
    expect(keys).toContain("PUT /webhdfs/v1/{path}?op=SETPERMISSION");
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(22);
  });
});

describe("OrchidClient", () => {
  test("getFileStatus hits the webhdfs path with op and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(FILE_STATUS));
    const client = new OrchidClient({ fetch });
    const result = await client.getFileStatus({ path: "/data/report.csv" });
    expect(result).toEqual(FILE_STATUS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azuredatalakestore.net");
    expect(url.pathname).toBe("/webhdfs/v1/data/report.csv");
    expect(url.searchParams.get("op")).toBe("GETFILESTATUS");
    expect(url.searchParams.get("api-version")).toBe("2016-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("create issues PUT with write=true and streams the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.create({ path: "/a/b.txt", overwrite: true, content: "hello" });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.searchParams.get("op")).toBe("CREATE");
    expect(url.searchParams.get("write")).toBe("true");
    expect(url.searchParams.get("overwrite")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe("hello");
  });

  test("path segments are encoded and must be absolute", async () => {
    const { fetch, calls } = mockFetch(() => json({ boolean: true }));
    const client = new OrchidClient({ fetch });
    await client.mkdirs({ path: "/dir with space/child" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/webhdfs/v1/dir%20with%20space/child");
    expect(() => client.buildUrl("/webhdfs/v1/x")).not.toThrow();
    await expect(client.mkdirs({ path: "relative" })).rejects.toThrow("must start with '/'");
  });

  test("delete returns the FileOperationResult and passes recursive", async () => {
    const { fetch, calls } = mockFetch(() => json({ boolean: false }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete({ path: "/tmp", recursive: true });
    expect(result).toEqual({ boolean: false });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("recursive")).toBe("true");
  });

  test("open returns raw bytes from the octet-stream response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(new TextEncoder().encode("file-bytes"), { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const bytes = await client.open({ path: "/a.txt", length: 10, offset: 0 });
    expect(new TextDecoder().decode(bytes)).toBe("file-bytes");
    expect(calls[0]?.headers.get("Accept")).toBe("application/octet-stream");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("read")).toBe("true");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FILE_STATUS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFileStatus({ path: "/a.txt" })).resolves.toEqual(FILE_STATUS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getContentSummary({ path: "/a.txt" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ remoteException: { exception: "FileNotFoundException" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getFileStatus({ path: "/missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAclStatus({ path: "/a" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/webhdfs/v1/a")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, accessToken: "a\r\nb" });
    await expect(injected.getAclStatus({ path: "/a" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getFileStatus({ path: "/a" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain("POST /WebHdfsExt/{path}");
    expect(keys).toContain("DELETE /webhdfs/v1/{path}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_file_status handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(FILE_STATUS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_file_status");
    if (!tool) {
      throw new Error("get_file_status tool missing");
    }
    const result = await tool.handler({ path: "/data/report.csv" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILE_STATUS));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("op")).toBe("GETFILESTATUS");
  });

  test("check_access validates the rwx schema and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ remoteException: { exception: "AccessControlException" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_access", { path: "/a", fsaction: "rwq" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("check_access", { path: "/a", fsaction: "rwx" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("rename passes destination and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ boolean: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("rename", { path: "/from.txt", destination: "/to.txt" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ boolean: true }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("destination")).toBe("/to.txt");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });

  test("open tool decodes the byte stream into text", async () => {
    const { fetch } = mockFetch(() => new Response(new TextEncoder().encode("streamed"), { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open");
    if (!tool) {
      throw new Error("open tool missing");
    }
    const result = await tool.handler({ path: "/a.txt", length: 8 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("streamed");
  });

  test("create tool reports the created status without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create");
    if (!tool) {
      throw new Error("create tool missing");
    }
    const result = await tool.handler({ path: "/a.txt", content: "data" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("PUT");
  });
});
