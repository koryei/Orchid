import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const abuBody = {
  id: "a1234567890",
  method: "abu",
  params: {
    merchantId: "000111222333456",
    oldAccountNumber: "5573491171027315",
    oldExpirationDate: "0714",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /v1/maws"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("abuPost posts JSON to /v1/maws and decodes the response", async () => {
    const payload = {
      jsonrpc: "2.0",
      id: "a1234567890",
      result: { newAccountNumber: "5573491171027318", reasonIdentifier: "EXPIRY" },
      status: true,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const response = await client.abuPost(abuBody);
    expect(response).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/maws/v1/maws");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(abuBody);
  });

  test("abuPost sends the bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: true }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.abuPost(abuBody);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("honours a custom base URL and preserves the endpoint path", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: true }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/sandbox/" });
    await client.abuPost(abuBody);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/sandbox/v1/maws");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.abuPost(abuBody)).resolves.toEqual({ status: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.abuPost(abuBody).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not provisioned" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.abuPost(abuBody)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.abuPost(abuBody)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.abuPost(abuBody, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal outside the base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/maws")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://api.mastercard.com/maws" }).buildUrl("/../evil")
    ).toThrow("Path traversal outside base URL blocked");
    expect(() =>
      new OrchidClient({ baseUrl: "https://api.mastercard.com/maws" }).buildUrl("/v1/maws")
    ).not.toThrow();
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({ status: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.abuPost(abuBody)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /v1/maws"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(abuBody).success).toBe(true);
    }
  });

  test("abu_post handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: true, id: "a1234567890" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "abu_post");
    if (!tool) {
      throw new Error("abu_post tool missing");
    }
    const result = await tool.handler(abuBody);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":true,"id":"a1234567890"}');
    expect(calls).toHaveLength(1);
  });

  test("abu_post handler rejects invalid input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not provisioned" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("abu_post", { id: "1", method: "abu", params: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("abu_post", abuBody);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
