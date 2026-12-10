import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeResourceName,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /download/{resourceName}",
      "POST /media/{resourceName}",
      "GET /v4/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation decodes the long-running operation and hits /v4/{name}", async () => {
    const operation = { name: "operations/12345", done: true, response: { sdfDownloadTaskId: "1" } };
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch });
    const result = await client.getOperation({ name: "operations/12345" });
    expect(result).toEqual(operation);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v4/operations/12345");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("downloadMedia forces alt=media and forwards Google query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceName: "files/abc" }));
    const client = createClient({ fetch, accessToken: "client-token", apiKey: "client-key" });
    const result = await client.downloadMedia({
      resourceName: "files/abc",
      quotaUser: "quota-1",
      prettyPrint: true,
      xgafv: "2",
    });
    expect(result).toEqual({ resourceName: "files/abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/download/files/abc");
    expect(url.searchParams.get("alt")).toBe("media");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("uploadMedia POSTs the payload as application/octet-stream", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceName: "files/xyz" }));
    const client = new OrchidClient({ fetch });
    const result = await client.uploadMedia({
      resourceName: "files/xyz",
      body: "binary-payload",
      uploadType: "multipart",
    });
    expect(result.resourceName).toBe("files/xyz");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("binary-payload");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/media/files/xyz");
    expect(url.searchParams.get("uploadType")).toBe("multipart");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" })
        : json({ name: "operations/1", done: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation({ name: "operations/1" })).resolves.toEqual({
      name: "operations/1",
      done: false,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation({ name: "operations/2" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.downloadMedia({ resourceName: "files/a" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation({ name: "operations/3" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("retries network failures and rethrows the last error", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getOperation({ name: "operations/4" })).rejects.toThrow("socket hang up");
    expect(attempts).toBe(2);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getOperation({ name: "operations/5" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v4/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://displayvideo.googleapis.com" }).buildUrl(
        "//evil.test/v4/x"
      )
    ).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getOperation({ name: "operations/6" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("encodeResourceName", () => {
  test("preserves slashes, encodes segments and blocks traversal", () => {
    expect(encodeResourceName("files/a b/c")).toBe("files/a%20b/c");
    expect(encodeResourceName("/files/abc")).toBe("files/abc");
    expect(() => encodeResourceName("files/../../etc/passwd")).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => encodeResourceName("")).toThrow("Resource name must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /download/{resourceName}",
      "POST /media/{resourceName}",
      "GET /v4/{name}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("download_media handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceName: "files/abc" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "download_media");
    if (!tool) {
      throw new Error("download_media tool missing");
    }
    const result = await tool.handler({ resourceName: "files/abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"resourceName":"files/abc"}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("alt")).toBe("media");
  });

  test("get_sdf_download_operation validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_sdf_download_operation", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_sdf_download_operation", { name: "operations/9" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("upload_media handler posts the media body", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceName: "files/xyz" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("upload_media", {
      resourceName: "files/xyz",
      body: "payload",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("payload");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
