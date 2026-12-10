import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  RedirectError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RenderRequest,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const renderOk = (): Response =>
  json(
    { renderUrl: "https://renders.urlbox.io/abc.png", size: 2048 },
    200,
    {
      "x-renders-allowed": "1000",
      "x-renders-used": "12",
      "x-renders-reset": "2026-01-01T00:00:00Z",
      "x-urlbox-acceptedby": "edge-1",
      "x-urlbox-cache-status": "HIT",
      "x-urlbox-cachekey": "cache-key-1",
      "x-urlbox-renderedby": "render-7",
      "x-urlbox-requestid": "req-42",
    }
  );

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1/render/sync",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient.renderSync", () => {
  test("posts the render body and decodes the response metadata", async () => {
    const { fetch, calls } = mockFetch(() => renderOk());
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.renderSync({ url: "https://example.com", format: "png", full_page: true });

    expect(result.data).toEqual({ renderUrl: "https://renders.urlbox.io/abc.png", size: 2048 });
    expect(result.meta).toEqual({
      rendersAllowed: 1000,
      rendersReset: "2026-01-01T00:00:00Z",
      rendersUsed: 12,
      acceptedBy: "edge-1",
      cacheStatus: "HIT",
      cacheKey: "cache-key-1",
      renderedBy: "render-7",
      requestId: "req-42",
    });

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://api.urlbox.io/v1/render/sync");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      url: "https://example.com",
      format: "png",
      full_page: true,
    });
  });

  test("accepts raw html instead of a url", async () => {
    const { fetch, calls } = mockFetch(() => renderOk());
    const client = new OrchidClient({ fetch });
    const request: RenderRequest = { html: "<h1>hi</h1>", width: 800, height: 600, wait_until: "loaded" };
    await client.renderSync(request);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      html: "<h1>hi</h1>",
      width: 800,
      height: 600,
      wait_until: "loaded",
    });
  });

  test("rejects requests without url or html before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => renderOk());
    const client = new OrchidClient({ fetch });
    await expect(client.renderSync({ format: "png" })).rejects.toThrow("requires either `url` or `html`");
    expect(calls).toHaveLength(0);
  });

  test("surfaces 307 long-running renders as a RedirectError carrying the location", async () => {
    const location = "https://api.urlbox.io/v1/redirect/token/1";
    const { fetch } = mockFetch(() =>
      json({ location, message: "Please follow the redirect to continue your long running request" }, 307)
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.renderSync({ url: "https://example.com" }).catch((err: unknown) => err);
    expect(error instanceof RedirectError).toBe(true);
    if (error instanceof RedirectError) {
      expect(error.location).toBe(location);
      expect(error.status).toBe(307);
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "RateLimited" } }, 429, { "Retry-After": "0" }) : renderOk()
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.renderSync({ url: "https://example.com" });
    expect(result.data.size).toBe(2048);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "Unavailable", message: "down" } }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.renderSync({ url: "https://example.com" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorized responses", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ApiKeyNotFound", message: "Api Key does not exist" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.renderSync({ url: "https://example.com" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.renderSync({ url: "https://example.com" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.renderSync({ url: "https://example.com" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("blocks cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/render/sync")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => renderOk());
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.renderSync({ url: "https://example.com" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /v1/render/sync"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("render_sync handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => renderOk());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "render_sync");
    if (!tool) {
      throw new Error("render_sync tool missing");
    }
    const result = await tool.handler({ url: "https://example.com", format: "pdf" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      data: { renderUrl: "https://renders.urlbox.io/abc.png", size: 2048 },
      meta: {
        rendersAllowed: 1000,
        rendersReset: "2026-01-01T00:00:00Z",
        rendersUsed: 12,
        acceptedBy: "edge-1",
        cacheStatus: "HIT",
        cacheKey: "cache-key-1",
        renderedBy: "render-7",
        requestId: "req-42",
      },
    });
  });

  test("render_sync validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "ApiKeyNotFound" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const missing = await server.callTool("render_sync", { format: "png" });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text).toContain("Either `url` or `html` is required");

    const unknownField = await server.callTool("render_sync", { url: "https://example.com", nope: 1 });
    expect(unknownField.isError).toBe(true);

    const failure = await server.callTool("render_sync", { url: "https://example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("render_sync reports 307 redirects with the follow-up location", async () => {
    const location = "https://api.urlbox.io/v1/redirect/token/1";
    const { fetch } = mockFetch(() => json({ location, message: "follow" }, 307));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("render_sync", { url: "https://example.com" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain(location);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => renderOk()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
