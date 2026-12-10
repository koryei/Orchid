import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers all 48 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(48);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(48);
    expect(keys).toContain("GET /v0.5/heartbeat");
    expect(keys).toContain("GET /v0.5/hi-services/{service-id}");
    expect(keys).toContain("POST /v0.5/sessions");
    expect(keys).toContain("POST /v0.5/users/auth/on-notify");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getHeartbeat hits the gateway root and decodes the JSON probe", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "UP", timestamp: "2024-01-01T00:00:00.000Z" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getHeartbeat();
    expect(result.status).toBe("UP");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dev.ndhm.gov.in/gateway/v0.5/heartbeat");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOpenIdConfiguration returns the jwks_uri", async () => {
    const { fetch, calls } = mockFetch(() => json({ jwks_uri: "https://dev.ndhm.gov.in/gateway/v0.5/certs" }));
    const client = createClient({ fetch });
    const config = await client.getOpenIdConfiguration();
    expect(config.jwks_uri).toBe("https://dev.ndhm.gov.in/gateway/v0.5/certs");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/gateway/v0.5/.well-known/openid-configuration");
  });

  test("gateway headers and JSON body are forwarded for routed calls", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const client = new OrchidClient({ fetch, headers: { "X-CM-ID": "sbx" } });
    await client.initConsentRequest(
      { requestId: "r-1", timestamp: "2024-01-01T00:00:00.000Z", consent: { purpose: { code: "CAREMGT" } } },
      { authorization: "Bearer token", hiuId: "hiu-1" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("X-CM-ID")).toBe("sbx");
    expect(calls[0]?.headers.get("X-HIU-ID")).toBe("hiu-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requestId: "r-1",
      timestamp: "2024-01-01T00:00:00.000Z",
      consent: { purpose: { code: "CAREMGT" } },
    });
  });

  test("getServiceProfile encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "svc 1", type: "HIP", active: true }));
    const client = new OrchidClient({ fetch });
    const profile = await client.getServiceProfile("svc 1");
    expect(profile.type).toBe("HIP");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/gateway/v0.5/hi-services/svc%201");
  });

  test("createSession posts credentials and returns the token", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessToken: "abc", tokenType: "bearer", expiresIn: 1800 }));
    const client = new OrchidClient({ fetch });
    const session = await client.createSession({
      clientId: "cm",
      clientSecret: "secret",
      grantType: "client_credentials",
    });
    expect(session.tokenType).toBe("bearer");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      clientId: "cm",
      clientSecret: "secret",
      grantType: "client_credentials",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ status: "UP" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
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

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fetchConsent({ consentId: "c-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCerts()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}, 202));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHeartbeat({ cmId: "sbx\r\nX-Injected: 1" })).rejects.toThrow("Invalid CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getHeartbeat({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v0.5/heartbeat")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(48);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(48);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_heartbeat handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "UP" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_heartbeat");
    if (!tool) {
      throw new Error("get_heartbeat tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"UP\"}");
  });

  test("init_consent_request validates input and forwards routing headers", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("init_consent_request", { consent: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const accepted = await server.callTool("init_consent_request", {
      consent: { purpose: { code: "CAREMGT" } },
      cmId: "sbx",
      authorization: "Bearer token",
    });
    expect(accepted.isError).toBeUndefined();
    expect(accepted.content[0]?.text).toBe("accepted");
    expect(calls[0]?.headers.get("X-CM-ID")).toBe("sbx");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("create_session handler returns the issued token", async () => {
    const { fetch } = mockFetch(() => json({ accessToken: "abc", tokenType: "bearer" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_session", {
      clientId: "cm",
      clientSecret: "secret",
      grantType: "client_credentials",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"accessToken\":\"abc\",\"tokenType\":\"bearer\"}");
  });

  test("get_certs handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_certs", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(48);
  });
});
