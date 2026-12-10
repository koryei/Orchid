import { describe, expect, test } from "bun:test";
import { ApiError, DriveClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function textOf(toolText: string | undefined): string {
  return toolText ?? "<no text>";
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /about");
    expect(keys).toContain("POST /files/{fileId}/watch");
    expect(keys).toContain("PATCH /files/{fileId}/permissions/{permissionId}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("drive."))).toBe(true);
  });
});

describe("DriveClient", () => {
  test("aboutGet hits /about with system query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "drive#about" }));
    const client = new DriveClient({ fetch, apiKey: "key-123" });
    const about = await client.aboutGet({ fields: "user", prettyPrint: false });
    expect(about).toEqual({ kind: "drive#about" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/drive/v3/about");
    expect(url?.searchParams.get("fields")).toBe("user");
    expect(url?.searchParams.get("prettyPrint")).toBe("false");
    expect(url?.searchParams.get("key")).toBe("key-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("appsGet encodes the appId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "app 1" }));
    const client = createClient({ fetch });
    await client.appsGet({ appId: "app 1/x" });
    expect(calls[0]?.url.pathname).toBe("/drive/v3/apps/app%201%2Fx");
  });

  test("filesList forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ files: [] }));
    const client = new DriveClient({ fetch });
    await client.filesList({ q: "name = 'a'", pageSize: 5, supportsAllDrives: true });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/drive/v3/files");
    expect(url?.searchParams.get("q")).toBe("name = 'a'");
    expect(url?.searchParams.get("pageSize")).toBe("5");
    expect(url?.searchParams.get("supportsAllDrives")).toBe("true");
  });

  test("filesUpdate sends a PATCH with a JSON body and parents query", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "f1" }));
    const client = new DriveClient({ fetch, accessToken: "token" });
    await client.filesUpdate({ fileId: "f1", addParents: "p1", body: { name: "renamed" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe("/drive/v3/files/f1");
    expect(calls[0]?.url.searchParams.get("addParents")).toBe("p1");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "renamed" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("rejects missing path parameters and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new DriveClient({ fetch });
    await expect(client.commentsGet({ fileId: "", commentId: "c1" })).rejects.toThrow(
      "Missing required path parameter: fileId"
    );
    const hostile = new DriveClient({ fetch, headers: { "X-Evil": "a\r\nB: c" } });
    await expect(hostile.aboutGet()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError on 404", async () => {
    const retried = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new DriveClient({ fetch: retried.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.drivesList()).resolves.toEqual({ ok: true });
    expect(retried.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ error: "missing" }, 404));
    const failingClient = new DriveClient({ fetch: failing.fetch, maxRetries: 3 });
    const error = await failingClient.filesGet({ fileId: "nope" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: "missing" });
    }
    expect(failing.calls).toHaveLength(1);
  });

  test("rejects malformed JSON and cross-origin base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DriveClient({ fetch, maxRetries: 0 });
    await expect(client.aboutGet()).rejects.toThrow("Malformed JSON response");
    expect(() => new DriveClient({ baseUrl: "ftp://example.test" }).buildUrl("/about")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("files_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ files: [{ id: "f1" }] }));
    const tools = createMcpTools(new DriveClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "drive.files.list");
    if (!tool) {
      throw new Error("drive.files.list tool missing");
    }
    const result = await tool.handler({ q: "trashed = false" });
    if (result.isError) {
      throw new Error(`files_list handler failed: ${textOf(result.content[0]?.text)}`);
    }
    expect(result.content[0]?.text).toBe(JSON.stringify({ files: [{ id: "f1" }] }));
    expect(calls[0]?.url.searchParams.get("q")).toBe("trashed = false");
  });

  test("validates required parameters and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new DriveClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("drive_files_export", { fileId: "f1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("drive_files_export", {
      fileId: "f1",
      mimeType: "text/plain",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new DriveClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools.every((tool) => tool.description.includes(tool.path))).toBe(true);
  });
});
