import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: RequestInit["body"];
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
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
      "GET /v1dev/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("downloadMedia expands the resource name and forwards common query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceName: "files/abc" }));
    const client = new OrchidClient({ fetch });
    const media = await client.downloadMedia({
      resourceName: "files/abc",
      alt: "media",
      prettyPrint: true,
      dollarXgafv: "1",
    });
    expect(media).toEqual({ resourceName: "files/abc" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://displayvideo.googleapis.com");
    expect(url.pathname).toBe("/download/files/abc");
    expect(url.searchParams.get("alt")).toBe("media");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("uploadMedia posts an octet-stream body and returns the media resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceName: "files/xyz" }));
    const client = createClient({ fetch });
    const media = await client.uploadMedia({
      resourceName: "files/xyz",
      body: "binary-payload",
      uploadType: "media",
    });
    expect(media.resourceName).toBe("files/xyz");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("binary-payload");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/media/files/xyz");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("getOperation decodes the long-running operation payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        name: "operations/123",
        done: true,
        metadata: { "@type": "type.googleapis.com/google.example.Meta" },
        error: { code: 7, message: "denied", details: [{ reason: "forbidden" }, "ignored"] },
      })
    );
    const client = new OrchidClient({ fetch });
    const operation = await client.getOperation({ name: "operations/123", fields: "name,done" });
    expect(operation.name).toBe("operations/123");
    expect(operation.done).toBe(true);
    expect(operation.error).toEqual({
      code: 7,
      message: "denied",
      details: [{ reason: "forbidden" }],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1dev/operations/123");
    expect(url.searchParams.get("fields")).toBe("name,done");
  });

  test("client credentials are applied as query params and a bearer header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new OrchidClient({ fetch, apiKey: "api-key", accessToken: "oauth-token" });
    await client.getOperation({ name: "operations/1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("access_token")).toBe("oauth-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ done: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation({ name: "operations/1" })).resolves.toEqual({ done: false });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .downloadMedia({ resourceName: "files/a" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.downloadMedia({ resourceName: "files/a" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation({ name: "operations/1" })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.getOperation({ name: "operations/1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal segments", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1dev/operations/1")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    await expect(safe.downloadMedia({ resourceName: "../../etc/passwd" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getOperation({ name: "operations/1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /download/{resourceName}",
      "POST /media/{resourceName}",
      "GET /v1dev/{name}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("download_media handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceName: "files/a" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "download_media");
    if (!tool) {
      throw new Error("download_media tool missing");
    }
    const result = await tool.handler({ resourceName: "files/a", alt: "media" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"resourceName":"files/a"}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("alt")).toBe("media");
  });

  test("upload_media handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("upload_media", { resourceName: "files/a" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("upload_media", {
      resourceName: "files/a",
      body: "payload",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("get_sdf_download_operation handler returns the operation JSON", async () => {
    const { fetch } = mockFetch(() => json({ name: "operations/9", done: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_sdf_download_operation", { name: "operations/9" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "operations/9", done: true });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
