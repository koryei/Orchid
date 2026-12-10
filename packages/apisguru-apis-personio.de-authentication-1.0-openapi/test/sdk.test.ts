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

const CREDENTIALS = { clientId: "test-client-id", clientSecret: "test-client-secret" };
const MOCK_TOKEN = "mock-value-1234";

function tokenEnvelope(token = MOCK_TOKEN): unknown {
  return { success: true, data: { token } };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["POST /auth"]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("authenticate posts to /auth with credentials as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(tokenEnvelope()));
    const client = new OrchidClient({ fetch });
    const result = await client.authenticate(CREDENTIALS);

    expect(result.success).toBe(true);
    expect(result.data.token).toBe(MOCK_TOKEN);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.personio.de");
    expect(url.pathname).toBe("/v1/auth");
    expect(url.searchParams.get("client_id")).toBe(CREDENTIALS.clientId);
    expect(url.searchParams.get("client_secret")).toBe(CREDENTIALS.clientSecret);
  });

  test("authenticate honours a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json(tokenEnvelope()));
    const client = createClient({
      fetch,
      baseUrl: "https://sandbox.example.test/api/",
      headers: { "X-Tenant": "acme" },
    });
    await client.authenticate(CREDENTIALS);

    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sandbox.example.test");
    expect(url.pathname).toBe("/api/auth");
    expect(calls[0]?.headers.get("X-Tenant")).toBe("acme");
  });

  test("authenticate rejects a malformed success envelope", async () => {
    const { fetch } = mockFetch(() => json({ success: true, data: {} }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authenticate(CREDENTIALS)).rejects.toThrow(
      "Malformed authentication response"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(tokenEnvelope())
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.authenticate(CREDENTIALS)).resolves.toEqual({
      success: true,
      data: { token: MOCK_TOKEN },
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.authenticate(CREDENTIALS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authenticate(CREDENTIALS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authenticate(CREDENTIALS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.authenticate(CREDENTIALS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocol base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/auth")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before sending", async () => {
    const { fetch, calls } = mockFetch(() => json(tokenEnvelope()));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.authenticate(CREDENTIALS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /auth"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ clientId: "id" }).success).toBe(false);
    }
  });

  test("authenticate handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(tokenEnvelope()));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authenticate");
    if (!tool) {
      throw new Error("authenticate tool missing");
    }
    const result = await tool.handler(CREDENTIALS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ success: true, data: { token: MOCK_TOKEN } })
    );
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalid = await server.callTool("authenticate", { clientId: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("authenticate", CREDENTIALS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json(tokenEnvelope()));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
