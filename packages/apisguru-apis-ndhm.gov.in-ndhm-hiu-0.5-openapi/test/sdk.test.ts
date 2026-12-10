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

const EXPECTED_ENDPOINTS = [
  "GET /v0.5/.well-known/openid-configuration",
  "GET /v0.5/certs",
  "POST /v0.5/consent-requests/init",
  "POST /v0.5/consent-requests/on-init",
  "POST /v0.5/consent-requests/on-status",
  "POST /v0.5/consent-requests/status",
  "POST /v0.5/consents/fetch",
  "POST /v0.5/consents/hiu/notify",
  "POST /v0.5/consents/hiu/on-notify",
  "POST /v0.5/consents/on-fetch",
  "POST /v0.5/health-information/cm/request",
  "POST /v0.5/health-information/hiu/on-request",
  "POST /v0.5/health-information/notify",
  "POST /v0.5/health-information/transfer",
  "GET /v0.5/heartbeat",
  "POST /v0.5/patients/find",
  "POST /v0.5/patients/on-find",
  "POST /v0.5/sessions",
  "POST /v0.5/subscription-requests/cm/init",
  "POST /v0.5/subscription-requests/hiu/notify",
  "POST /v0.5/subscription-requests/hiu/on-init",
  "POST /v0.5/subscription-requests/hiu/on-notify",
  "POST /v0.5/subscriptions/hiu/notify",
  "POST /v0.5/subscriptions/hiu/on-notify",
  "POST /v0.5/users/auth/confirm",
  "POST /v0.5/users/auth/fetch-modes",
  "POST /v0.5/users/auth/init",
  "POST /v0.5/users/auth/notify",
  "POST /v0.5/users/auth/on-confirm",
  "POST /v0.5/users/auth/on-fetch-modes",
  "POST /v0.5/users/auth/on-init",
  "POST /v0.5/users/auth/on-notify",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getHeartbeat issues a GET without body and sends Authorization/X-CM-ID", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "UP", timestamp: "2024-01-01T00:00:00.000Z" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1", cmId: "sbx" });
    const result = await client.getHeartbeat();
    expect(result).toEqual({ status: "UP", timestamp: "2024-01-01T00:00:00.000Z" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dev.ndhm.gov.in/gateway/v0.5/heartbeat");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("token-1");
    expect(calls[0]?.headers.get("X-CM-ID")).toBe("sbx");
  });

  test("createSession posts the JSON body with Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessToken: "abc", tokenType: "bearer" }));
    const client = createClient({ fetch });
    const result = await client.createSession({ body: { clientId: "id", clientSecret: "secret" } });
    expect(result).toEqual({ accessToken: "abc", tokenType: "bearer" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientId: "id", clientSecret: "secret" });
  });

  test("per-call headers override client defaults and forward X-HIU-ID", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "default", cmId: "default-cm" });
    await client.initConsentRequest({
      body: { requestId: "r1" },
      authorization: "call-token",
      hiuId: "hiu-1",
      cmId: "call-cm",
      originId: "origin-1",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("call-token");
    expect(calls[0]?.headers.get("X-HIU-ID")).toBe("hiu-1");
    expect(calls[0]?.headers.get("X-CM-ID")).toBe("call-cm");
    expect(calls[0]?.headers.get("X-Origin-ID")).toBe("origin-1");
  });

  test("client constructor defaults populate X-HIP-ID and X-HIU-ID headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, hipId: "hip-9", hiuId: "hiu-9", originId: "origin-9" });
    await client.onFindPatient({ body: { requestId: "r1" } });
    expect(calls[0]?.headers.get("X-HIP-ID")).toBe("hip-9");
    expect(calls[0]?.headers.get("X-HIU-ID")).toBe("hiu-9");
    expect(calls[0]?.headers.get("X-Origin-ID")).toBe("origin-9");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "UP" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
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
    const { fetch, calls } = mockFetch(() => json({ error: { code: 10001, message: "unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.findPatient({ body: { query: {} } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCerts()).rejects.toThrow("Malformed JSON response");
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

  test("rejects non-HTTP base URLs and keeps hostile paths on the base origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v0.5/certs")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/gateway" });
    expect(client.buildUrl("/v0.5/certs").origin).toBe("https://example.test");
    expect(client.buildUrl("//evil.test/v0.5/certs").origin).toBe("https://example.test");
    expect(client.buildUrl("/../../evil.test/v0.5/certs").origin).toBe("https://example.test");
    expect(client.buildUrl("/v0.5/certs", { page: 2, empty: "" }).search).toBe("?page=2");
  });

  test("rejects CRLF sequences in header values (header injection)", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCerts({ authorization: "token\r\nX-Evil: 1" })).rejects.toThrow("Invalid CRLF");
  });

  test("returns undefined for empty successful bodies (202 Accepted)", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.initSubscriptionRequest({ body: { requestId: "r1" } })).resolves.toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const postTool = MCP_TOOLS.find((tool) => tool.method === "POST");
    expect(postTool?.inputSchema.safeParse({}).success).toBe(false);
    expect(postTool?.inputSchema.safeParse({ body: { requestId: "r1" } }).success).toBe(true);
  });

  test("GET tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.path === "/v0.5/certs");
    if (!tool) {
      throw new Error("certs tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"keys\":[]}");
    expect(calls[0]?.method).toBe("GET");
  });

  test("POST tool handler forwards the body and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 10001, message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("init_consent_request", { body: { requestId: "r1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ requestId: "r1" });

    const invalid = await server.callTool("init_consent_request", { body: "not-an-object" });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-ndhm.gov.in-ndhm-hiu-0.5-openapi");
    expect(server.version).toBe("0.5.0");
  });
});
