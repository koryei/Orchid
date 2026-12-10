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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /badge",
      "GET /convert",
      "POST /convert",
      "GET /status",
      "GET /validate",
      "POST /validate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getStatus decodes JSON from /status", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok", version: "1.0.0" }));
    const client = new OrchidClient({ fetch });
    const status = await client.getStatus();
    expect(status).toEqual({ status: "ok", version: "1.0.0" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://mermade.org.uk/api/v1/status");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
  });

  test("convertUrl forwards the source URL as a query param", async () => {
    const { fetch, calls } = mockFetch(() => json({ openapi: "3.0.0" }));
    const client = createClient({ fetch });
    const result = await client.convertUrl("https://example.test/swagger.json");
    expect(result).toEqual({ openapi: "3.0.0" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/convert");
    expect(url.searchParams.get("url")).toBe("https://example.test/swagger.json");
  });

  test("convert posts a multipart body with source and validate fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ openapi: "3.0.1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.convert({ source: "swagger: '2.0'", validate: "on" });
    expect(result).toEqual({ openapi: "3.0.1" });
    expect(calls[0]?.method).toBe("POST");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.get("source")).toBe("swagger: '2.0'");
      expect(body.get("validate")).toBe("on");
      expect(body.has("filename")).toBe(false);
    }
  });

  test("validateUrl decodes a validationResult payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ openapi: "3.0.0", errors: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.validateUrl("https://example.test/openapi.json");
    expect(result.openapi).toBe("3.0.0");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/validate");
    expect(url.searchParams.get("url")).toBe("https://example.test/openapi.json");
  });

  test("validate posts source text and decodes the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ openapi: "3.0.2" }));
    const client = new OrchidClient({ fetch });
    const result = await client.validate({ source: "openapi: 3.0.2" });
    expect(result.openapi).toBe("3.0.2");
    expect(calls[0]?.method).toBe("POST");
    const body = calls[0]?.body;
    if (body instanceof FormData) {
      expect(body.get("source")).toBe("openapi: 3.0.2");
    } else {
      throw new Error("expected multipart body");
    }
  });

  test("getBadge returns the raw redirect response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 301, headers: { Location: "https://example.test/badge.svg" } })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.getBadge("https://example.test/openapi.json");
    expect(response.status).toBe(301);
    expect(response.headers.get("Location")).toBe("https://example.test/badge.svg");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/badge");
    expect(url.searchParams.get("url")).toBe("https://example.test/openapi.json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStatus()).resolves.toEqual({ status: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.validate({ source: "bad" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("returns YAML responses as text", async () => {
    const { fetch } = mockFetch(
      () => new Response("openapi: 3.0.0\n", { status: 200, headers: { "Content-Type": "application/x-yaml" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.convertUrl("https://example.test/swagger.json")).resolves.toBe("openapi: 3.0.0\n");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getStatus({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/status")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getStatus()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /badge",
      "GET /convert",
      "POST /convert",
      "GET /status",
      "GET /validate",
      "POST /validate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "ok" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_status");
    if (!tool) {
      throw new Error("get_status tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"ok\"}");
  });

  test("validate handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "invalid" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("validate", { unexpected: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("validate", { source: "openapi: 3.0.0" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("convert_url handler forwards the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ openapi: "3.0.0" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("convert_url", { url: "https://example.test/swagger.json" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("url")).toBe("https://example.test/swagger.json");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
