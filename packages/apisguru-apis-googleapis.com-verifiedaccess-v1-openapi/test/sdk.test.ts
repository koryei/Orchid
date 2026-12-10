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
      "POST /v1/challenge",
      "POST /v1/challenge:verify",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createChallenge posts an empty JSON body to /v1/challenge", async () => {
    const challenge = { challenge: { data: "ZGF0YQ==", signature: "c2ln" } };
    const { fetch, calls } = mockFetch(() => json(challenge));
    const client = new OrchidClient({ fetch });
    const result = await client.createChallenge();
    expect(result).toEqual(challenge);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://verifiedaccess.googleapis.com/v1/challenge");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{}");
  });

  test("verifyChallengeResponse sends the signed response and forwards query params", async () => {
    const payload = { attestedDeviceId: "adid-1", devicePermanentId: "perm-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    const result = await client.verifyChallengeResponse({
      body: {
        challengeResponse: { data: "ZGF0YQ==", signature: "c2ln" },
        expectedIdentity: "user@example.com",
      },
      prettyPrint: true,
      quotaUser: "quota",
      alt: "json",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/challenge:verify");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      challengeResponse: { data: "ZGF0YQ==", signature: "c2ln" },
      expectedIdentity: "user@example.com",
    });
  });

  test("per-call query params override client defaults and honour a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiKey: "client-key" });
    await client.createChallenge({ key: "call-key", xgafv: "2", fields: "challenge" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/challenge");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("fields")).toBe("challenge");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ challenge: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createChallenge()).resolves.toEqual({ challenge: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createChallenge().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.verifyChallengeResponse({ body: {} })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createChallenge()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.createChallenge({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/challenge")).toThrow("Unsupported protocol");
  });

  test("keeps protocol-relative paths on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://verifiedaccess.googleapis.com" });
    const url = client.buildUrl("//evil.test/v1/challenge");
    expect(url.origin).toBe("https://verifiedaccess.googleapis.com");
    expect(url.hostname).toBe("verifiedaccess.googleapis.com");
  });

  test("rejects CRLF sequences in custom headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.createChallenge()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v1/challenge", "POST /v1/challenge:verify"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("verifiedaccess_challenge_create handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ challenge: { data: "ZA==" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "verifiedaccess_challenge_create");
    if (!tool) {
      throw new Error("verifiedaccess_challenge_create tool missing");
    }
    const result = await tool.handler({ prettyPrint: false });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"challenge\":{\"data\":\"ZA==\"}}");
    expect(calls).toHaveLength(1);
  });

  test("verifiedaccess_challenge_verify validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("verifiedaccess_challenge_verify", { body: { bogus: 1 } });
    expect(invalid.isError).toBe(true);
    const missingBody = await server.callTool("verifiedaccess_challenge_verify", {});
    expect(missingBody.isError).toBe(true);
    const failure = await server.callTool("verifiedaccess_challenge_verify", {
      body: { expectedIdentity: "user@example.com" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports both operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
