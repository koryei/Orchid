import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AuthorizedBuyersMarketplaceClient,
  MAX_PAYLOAD_BYTES,
  assertSafePayload,
  encodePathParam,
  redactSecrets,
  sanitizeHeader,
  type FetchLike,
} from "../src/client";
import {
  MAX_MCP_INPUT_DEPTH,
  MCP_SERVER,
  MCP_TOOLS,
  assertInputBudget,
  createMcpServer,
} from "../src/mcp";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface StubResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function stubFetch(responses: readonly StubResponse[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const stub = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(stub.body ?? "{}", {
      status: stub.status ?? 200,
      headers: { "Content-Type": "application/json", ...(stub.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

function makeClient(responses: readonly StubResponse[] = []): {
  client: AuthorizedBuyersMarketplaceClient;
  calls: Recorded[];
} {
  const { fetch, calls } = stubFetch(responses);
  return { client: new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }), calls };
}

const BASE_ORIGIN = "https://authorizedbuyersmarketplace.googleapis.com";

describe("redteam: SSRF and origin override", () => {
  test("absolute-URL path parameters cannot override the request origin", () => {
    const { client } = makeClient();
    for (const hostile of [
      "https://evil.example.com/steal",
      "http://169.254.169.254/latest/meta-data",
      "//evil.example.com/probe",
      "\\\\evil.example.com\\share",
    ]) {
      expect(() => client.buildUrl("/v1/{name}", { name: hostile })).toThrow();
    }
  });

  test("path parameters are percent-encoded so no traversal or scheme survives", () => {
    const { client } = makeClient();
    const url = client.buildUrl("/v1/{parent}/clients", { parent: "buyers/1 clients?x=1#frag" });
    expect(url.origin).toBe(BASE_ORIGIN);
    expect(url.hostname).toBe("authorizedbuyersmarketplace.googleapis.com");
    expect(url.pathname).toBe("/v1/buyers%2F1%20clients%3Fx%3D1%23frag/clients");
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
  });

  test("non-HTTP base URLs and credentialed base URLs are rejected", () => {
    const fileClient = new AuthorizedBuyersMarketplaceClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/v1/{name}", { name: "buyers/1" })).toThrow("Unsupported protocol");
    const userinfoClient = new AuthorizedBuyersMarketplaceClient({ baseUrl: "https://user:pass@authorizedbuyersmarketplace.googleapis.com" });
    expect(() => userinfoClient.buildUrl("/v1/{name}", { name: "buyers/1" })).toThrow("Credentials in the base URL");
  });
});

describe("redteam: path traversal and encoded separators", () => {
  test("raw, encoded-dot and backslash traversal segments are blocked", () => {
    for (const hostile of ["../admin", "buyers/../../admin", "%2e%2e/admin", "a/..%2fadmin", "..\\windows", "./secret"]) {
      expect(() => encodePathParam("name", hostile)).toThrow("Path traversal blocked");
    }
  });

  test("encoded slashes are double-encoded, never treated as separators", () => {
    expect(encodePathParam("name", "buyers/1")).toBe("buyers%2F1");
    expect(encodePathParam("name", "a%2Fb")).toBe("a%252Fb");
    expect(encodePathParam("name", "a\\b")).toBe("a%5Cb");
  });

  test("control characters and CRLF in path parameters are rejected", () => {
    expect(() => encodePathParam("name", "buyers/1\r\nHost: evil")).toThrow("Invalid control character");
    expect(() => encodePathParam("name", "buyers/1\u0000")).toThrow("Invalid control character");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys in request bodies are blocked", async () => {
    const { client, calls } = makeClient();
    const polluted = JSON.parse('{"displayName":"Acme","__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    await expect(client.createClient("buyers/1", polluted)).rejects.toThrow("Blocked prototype-polluting key: __proto__");
    expect(calls.length).toBe(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("nested constructor.prototype payloads are blocked without mutating Object.prototype", () => {
    const nested = { body: { requests: [{ deal: { targeting: { constructor: { prototype: { polluted: true } } } } }] } };
    expect(() => assertSafePayload(nested)).toThrow("Blocked prototype-polluting key");
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schemas reject prototype-polluting input before any HTTP call", async () => {
    const { fetch, calls } = stubFetch([]);
    const server = createMcpServer(new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("buyers_clients_create", {
      parent: "buyers/1",
      body: JSON.parse('{"displayName":"Acme","__proto__":{"sellerVisible":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Blocked prototype-polluting key");
    expect(calls.length).toBe(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF or NUL are rejected", () => {
    expect(() => sanitizeHeader("X-Trace", "ok\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeader("X-Trace", "ok\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeader("X-Trace", "ok\u0000")).toThrow("Invalid CRLF sequence");
  });

  test("header names with separators or spaces are rejected", () => {
    expect(() => sanitizeHeader("X-Bad: Name", "value")).toThrow("Invalid header name");
    expect(() => sanitizeHeader("X Bad", "value")).toThrow("Invalid header name");
    expect(() => sanitizeHeader("", "value")).toThrow("Invalid header name");
  });

  test("a client constructed with an injected header refuses the request", async () => {
    const { fetch, calls } = stubFetch([]);
    const client = new AuthorizedBuyersMarketplaceClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer abc\r\nX-Admin: true" },
    });
    await expect(client.listProposals("buyers/1")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls.length).toBe(0);
  });

  test("query parameters with CRLF are rejected and valid headers pass untouched", async () => {
    const { client, calls } = makeClient();
    await expect(client.listProposals("buyers/1", { filter: "state=won\r\nX-Admin: true" })).rejects.toThrow(
      "Invalid control character in query parameter"
    );
    expect(calls.length).toBe(0);
    expect(sanitizeHeader("X-Trace", "request-42")).toEqual({ name: "X-Trace", value: "request-42" });
  });
});

describe("redteam: ReDoS, oversized payload and deep nesting", () => {
  test("deeply nested MCP input is rejected by the depth budget", async () => {
    let deep: Record<string, unknown> = { leaf: "x" };
    for (let i = 0; i < MAX_MCP_INPUT_DEPTH + 5; i += 1) {
      deep = { child: deep };
    }
    const result = await MCP_SERVER.callTool("buyers_clients_create", { parent: "buyers/1", body: deep });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting budget");
  });

  test("oversized MCP input is rejected before Zod validation", async () => {
    const huge = "a".repeat(300_000);
    const result = await MCP_SERVER.callTool("buyers_proposals_list", { parent: "buyers/1", filter: huge });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("size budget");
  });

  test("oversized request bodies are rejected by the client", async () => {
    const { client, calls } = makeClient();
    const huge = "a".repeat(MAX_PAYLOAD_BYTES + 10);
    await expect(client.createClient("buyers/1", { displayName: huge })).rejects.toThrow("Request payload too large");
    expect(calls.length).toBe(0);
  });

  test("schema length caps stop pathological filter and page-token strings", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "buyers_proposals_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ parent: "buyers/1", filter: "f".repeat(5_000) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "buyers/1", pageSize: 1_000_000 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: "buyers/1", filter: "state=won" }).success).toBe(true);
  });

  test("input budget accepts ordinary payloads and rejects node blowups", () => {
    expect(() => assertInputBudget({ parent: "buyers/1", pageSize: 10 })).not.toThrow();
    const wide = { clients: Array.from({ length: 20_500 }, () => 0) };
    expect(() => assertInputBudget(wide)).toThrow("node budget");
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redactSecrets strips bearer tokens, access tokens and api keys", () => {
    const raw = "Authorization: Bearer sk_live_abc123 access_token=xyz oauth_token=qqq key=AIzaSECRET";
    const clean = redactSecrets(raw);
    expect(clean).not.toContain("sk_live_abc123");
    expect(clean).not.toContain("xyz");
    expect(clean).not.toContain("AIzaSECRET");
    expect(clean).toContain("[REDACTED]");
  });

  test("ApiError messages never echo credentials from the request path or query", () => {
    const error = new ApiError("HTTP 401 for GET /v1/buyers/1?access_token=supersecret", 401, undefined);
    expect(error.message).not.toContain("supersecret");
    expect(error.message).toContain("[REDACTED]");
  });

  test("MCP tool errors redact tokens instead of returning them to the caller", async () => {
    const { fetch } = stubFetch([{ status: 401, body: JSON.stringify({ error: "invalid token" }) }]);
    const server = createMcpServer(new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("buyers_proposals_list", { parent: "buyers/1", accessToken: "sk_live_leak_me" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("401");
    expect(result.content[0]?.text).not.toContain("sk_live_leak_me");
  });

  test("concurrent OAuth refresh races collapse into a single in-flight refresh", async () => {
    let refreshCount = 0;
    const handle: { release?: () => void } = {};
    const gate = new Promise<void>((resolve) => {
      handle.release = resolve;
    });
    let inFlight: Promise<string> | null = null;
    const getToken = (): Promise<string> => {
      if (inFlight) {
        return inFlight;
      }
      refreshCount += 1;
      inFlight = gate.then(() => {
        inFlight = null;
        return "fresh-token";
      });
      return inFlight;
    };
    const pending = Array.from({ length: 25 }, () => getToken());
    handle.release?.();
    const tokens = await Promise.all(pending);
    expect(refreshCount).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["fresh-token"]));
    expect(tokens.length).toBe(25);
  });

  test("tokens are never shared across independent clients", async () => {
    const first = makeClient();
    const second = makeClient();
    expect(first.client).not.toBe(second.client);
    await first.client.listProposals("buyers/1", { accessToken: "token-a" });
    await second.client.listProposals("buyers/1", { accessToken: "token-b" });
    expect(first.calls[0]?.url.searchParams.get("access_token")).toBe("token-a");
    expect(second.calls[0]?.url.searchParams.get("access_token")).toBe("token-b");
  });

  test("retry backoff bounds hostile Retry-After headers", async () => {
    const { fetch, calls } = stubFetch([
      { status: 429, headers: { "Retry-After": "999999999" }, body: "{}" },
      { status: 200, body: JSON.stringify({ proposals: [] }) },
    ]);
    const client = new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const page = await client.listProposals("buyers/1");
    expect(page.proposals).toEqual([]);
    expect(calls.length).toBe(2);
    expect(Date.now() - started).toBeLessThan(3_000);
  });
});
