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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers all 30 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("GET /v0.5/.well-known/openid-configuration");
    expect(keys).toContain("POST /v0.5/sessions");
    expect(keys).toContain("POST /v0.5/users/auth/on-notify");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOpenIdConfiguration hits the well-known endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ jwks_uri: "https://ncg-gateway/certs" }));
    const client = new OrchidClient({ fetch });
    const config = await client.getOpenIdConfiguration();
    expect(config.jwks_uri).toBe("https://ncg-gateway/certs");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dev.ndhm.gov.in/gateway/v0.5/.well-known/openid-configuration");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createSession posts the credentials and returns the token payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accessToken: "abc", expiresIn: 1800, tokenType: "bearer" })
    );
    const client = createClient({ fetch });
    const session = await client.createSession({ clientId: "cm-id", clientSecret: "cm-secret" });
    expect(session.accessToken).toBe("abc");
    expect(session.expiresIn).toBe(1800);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "cm-id", clientSecret: "cm-secret" });
  });

  test("discoverCareContexts forwards the Authorization and X-HIP-ID headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, token: "Bearer token-1" });
    const result = await client.discoverCareContexts(
      { transactionId: "t-1" },
      { headers: { "X-HIP-ID": "hip-1" } }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.url).toBe("https://dev.ndhm.gov.in/gateway/v0.5/care-contexts/discover");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("X-HIP-ID")).toBe("hip-1");
  });

  test("getHeartbeat decodes the status payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "UP", timestamp: "2024-01-01T00:00:00.000Z" })
    );
    const client = new OrchidClient({ fetch });
    const heartbeat = await client.getHeartbeat();
    expect(heartbeat.status).toBe("UP");
    expect(calls[0]?.url).toBe("https://dev.ndhm.gov.in/gateway/v0.5/heartbeat");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 1000, message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ keys: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCerts()).resolves.toEqual({ keys: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 1000, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCerts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 1000, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 10001, message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getHeartbeat()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCerts()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getHeartbeat({ headers: { "X-HIP-ID": "bad\r\nInjected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCerts({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v0.5/certs")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_certs handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ keys: [{ kid: "k-1", kty: "EC" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_certs");
    if (!tool) {
      throw new Error("get_certs tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ keys: [{ kid: "k-1", kty: "EC" }] });
  });

  test("link_init forwards headers and body, and rejects unknown input keys", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("link_init", { unexpected: true });
    expect(invalid.isError).toBe(true);
    const result = await server.callTool("link_init", {
      authorization: "Bearer t",
      xHipId: "hip-1",
      body: { transactionId: "tx-1" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("X-HIP-ID")).toBe("hip-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ transactionId: "tx-1" });
  });

  test("create_session validates its body shape", async () => {
    const { fetch } = mockFetch(() => json({ accessToken: "tok" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_session", { body: { clientId: "only-id" } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_session", { body: { clientId: "id", clientSecret: "secret" } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({ accessToken: "tok" });
  });

  test("HTTP failures surface as tool errors and unknown tools are rejected", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 10001, message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_heartbeat", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknownTool = await server.callTool("does_not_exist", {});
    expect(unknownTool.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
