import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataLakeStoreFileSystemClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FileStatusesResult,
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

const FILE_PATH = "/data/dir/file.csv";
const DESTINATION = "/data/dir/target.csv";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(23);
    expect(keys).toContain("POST /WebHdfsExt/{filePath}");
    expect(keys).toContain("PUT /webhdfs/v1/{path}");
    expect(keys).toContain("GET /webhdfs/va/{getContentSummaryFilePath}?op=GETCONTENTSUMMARY");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DataLakeStoreFileSystemClient", () => {
  test("mkdirs targets the default server with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ boolean: true }));
    const client = new DataLakeStoreFileSystemClient({ fetch, token: "secret-token" });
    const result = await client.mkdirs("/data/dir");
    expect(result).toEqual({ boolean: true });
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/webhdfs/v1/data/dir");
    expect(url.searchParams.get("op")).toBe("MKDIRS");
    expect(url.searchParams.get("api-version")).toBe("2015-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listFileStatus forwards pagination parameters", async () => {
    const payload: FileStatusesResult = { FileStatuses: { FileStatus: [{ type: "FILE", length: 12 }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: "https://account.azuredatalakestore.net" });
    const result = await client.listFileStatus("/data", { listSize: 5, listAfter: "b", listBefore: "z" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://account.azuredatalakestore.net");
    expect(url.pathname).toBe("/webhdfs/v1/data");
    expect(url.searchParams.get("op")).toBe("MSLISTSTATUS");
    expect(url.searchParams.get("listSize")).toBe("5");
    expect(url.searchParams.get("listAfter")).toBe("b");
    expect(url.searchParams.get("listBefore")).toBe("z");
  });

  test("fixed query templates send their constant operations", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DataLakeStoreFileSystemClient({ fetch });
    await client.getAclStatus("/data/dir");
    await client.flush(FILE_PATH);
    const aclUrl = new URL(calls[0]?.url ?? "");
    expect(aclUrl.pathname).toBe("/webhdfs/v1/data/dir");
    expect(aclUrl.searchParams.get("op")).toBe("MSGETACLSTATUS");
    const flushUrl = new URL(calls[1]?.url ?? "");
    expect(flushUrl.pathname).toBe("/webhdfs/v1/data/dir/file.csv");
    expect(flushUrl.searchParams.get("op")).toBe("APPEND");
    expect(flushUrl.searchParams.get("append")).toBe("true");
    expect(flushUrl.searchParams.get("flush")).toBe("true");
    expect(calls[1]?.method).toBe("POST");
  });

  test("concat serializes the sources array and create sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DataLakeStoreFileSystemClient({ fetch });
    await client.concat(DESTINATION, ["/a", "/b"]);
    await client.create(FILE_PATH, "payload", { overwrite: true });
    const concatUrl = new URL(calls[0]?.url ?? "");
    expect(concatUrl.searchParams.get("sources")).toBe("/a,/b");
    expect(concatUrl.searchParams.get("op")).toBe("CONCAT");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.body).toBe("payload");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/octet-stream");
    const createUrl = new URL(calls[1]?.url ?? "");
    expect(createUrl.searchParams.get("op")).toBe("CREATE");
    expect(createUrl.searchParams.get("write")).toBe("true");
    expect(createUrl.searchParams.get("overwrite")).toBe("true");
  });

  test("open returns raw bytes while concurrentAppend sets the transfer encoding", async () => {
    const { fetch, calls } = mockFetch(() => new Response(new Uint8Array([104, 105]), { status: 200 }));
    const client = new DataLakeStoreFileSystemClient({ fetch });
    const bytes = await client.open(FILE_PATH, { offset: 0, length: 2 });
    expect(new TextDecoder().decode(bytes)).toBe("hi");
    const openUrl = new URL(calls[0]?.url ?? "");
    expect(openUrl.searchParams.get("op")).toBe("OPEN");
    expect(openUrl.searchParams.get("read")).toBe("true");
    expect(openUrl.searchParams.get("length")).toBe("2");

    await client.concurrentAppend(FILE_PATH, "more", { appendMode: "autocreate" });
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.headers.get("Transfer-Encoding")).toBe("chunked");
    const appendUrl = new URL(calls[1]?.url ?? "");
    expect(appendUrl.pathname).toBe("/WebHdfsExt/data/dir/file.csv");
    expect(appendUrl.searchParams.get("op")).toBe("CONCURRENTAPPEND");
    expect(appendUrl.searchParams.get("appendMode")).toBe("autocreate");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ boolean: true })
    );
    const client = new DataLakeStoreFileSystemClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.delete(FILE_PATH)).resolves.toEqual({ boolean: true });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DataLakeStoreFileSystemClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.delete(FILE_PATH).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF header injection and cross-origin base URLs", async () => {
    const traversal = new DataLakeStoreFileSystemClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.mkdirs("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const injected = new DataLakeStoreFileSystemClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "abc\r\nX-Evil: 1",
    });
    await expect(injected.mkdirs("/data")).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() =>
      new DataLakeStoreFileSystemClient({ baseUrl: "ftp://example.test" }).buildUrl("/webhdfs")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_file_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ FileStatus: { type: "FILE", length: 3 } }));
    const tools = createMcpTools(new DataLakeStoreFileSystemClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "filesystem_get_file_status");
    if (!tool) {
      throw new Error("filesystem_get_file_status tool missing");
    }
    const result = await tool.handler({ getFilePath: FILE_PATH });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"FileStatus\":{\"type\":\"FILE\",\"length\":3}}");
  });

  test("rename validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DataLakeStoreFileSystemClient({ fetch }));
    const invalid = await server.callTool("filesystem_rename", {
      renameFilePath: "",
      destination: DESTINATION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("filesystem_rename", {
      renameFilePath: FILE_PATH,
      destination: DESTINATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("set_acl forwards the parsed aclspec and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new DataLakeStoreFileSystemClient({ fetch }));
    const result = await server.callTool("filesystem_set_acl", {
      setAclFilePath: FILE_PATH,
      aclspec: "user:someone:rwx",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("aclspec")).toBe("user:someone:rwx");
    expect(url.searchParams.get("op")).toBe("SETACL");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
