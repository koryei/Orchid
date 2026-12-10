import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathParam,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const challengeSet = {
  record: [
    {
      digest: "digest-value",
      fqdn: "example.com",
      updateTime: "2024-01-01T00:00:00Z",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/acmeChallengeSets/{rootDomain}",
      "POST /v1/acmeChallengeSets/{rootDomain}:rotateChallenges",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAcmeChallengeSet hits the domain path and decodes the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json(challengeSet));
    const client = new OrchidClient({ fetch });
    const result = await client.getAcmeChallengeSet("example.com");
    expect(result).toEqual(challengeSet);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://acmedns.googleapis.com/v1/acmeChallengeSets/example.com");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("getAcmeChallengeSet forwards common system query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ record: [] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getAcmeChallengeSet("sub.example.com", {
      xgafv: "2",
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota-1",
      fields: "record",
      callback: "cb",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/acmeChallengeSets/sub.example.com");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("fields")).toBe("record");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("rotateChallenges posts the request body to the custom method path", async () => {
    const { fetch, calls } = mockFetch(() => json(challengeSet));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const body = {
      accessToken: "token-value",
      keepExpiredRecords: false,
      recordsToAdd: [{ digest: "new-digest", fqdn: "example.com" }],
    };
    const result = await client.rotateChallenges("example.com", body);
    expect(result).toEqual(challengeSet);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/acmeChallengeSets/example.com:rotateChallenges");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(challengeSet)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAcmeChallengeSet("example.com")).resolves.toEqual(challengeSet);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAcmeChallengeSet("example.com").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.rotateChallenges("example.com", {})).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAcmeChallengeSet("example.com")).rejects.toThrow("Malformed JSON response");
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
      client.getAcmeChallengeSet("example.com", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    expect(() => encodePathParam("../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => encodePathParam("a/b")).toThrow("Unsafe path parameter");
    expect(encodePathParam("example.com")).toBe("example.com");
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/v1/acmeChallengeSets/{rootDomain}", { rootDomain: "example.com" })
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/acmeChallengeSets/{rootDomain}",
      "POST /v1/acmeChallengeSets/{rootDomain}:rotateChallenges",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("acme_challenge_sets_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(challengeSet));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "acme_challenge_sets_get");
    if (!tool) {
      throw new Error("acme_challenge_sets_get tool missing");
    }
    const result = await tool.handler({ rootDomain: "example.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(challengeSet));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/acmeChallengeSets/example.com");
  });

  test("rotate_challenges handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("acme_challenge_sets_rotate_challenges", { rootDomain: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("acme_challenge_sets_rotate_challenges", {
      rootDomain: "example.com",
      accessToken: "token-value",
      recordsToAdd: [{ digest: "d" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      accessToken: "token-value",
      recordsToAdd: [{ digest: "d" }],
    });
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
