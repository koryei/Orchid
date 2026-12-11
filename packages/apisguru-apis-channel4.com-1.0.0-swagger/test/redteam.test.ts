import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ATOM = '<?xml version="1.0"?><feed><title>Channel 4</title></feed>';

function atom(body: string = ATOM, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/atom+xml", ...headers },
  });
}

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

describe("red team: SSRF and origin override", () => {
  test("hostile path values cannot redirect the request to another host", () => {
    const client = new OrchidClient({ baseUrl: "https://channel4.com/pmlsd", apiKey: "k" });
    expect(() => client.buildUrl("/{brand-web-safe-title}.atom", { "brand-web-safe-title": "a/../../evil" }))
      .toThrow("Path separator rejected");
    expect(() => client.buildUrl("/{brand-web-safe-title}.atom", { "brand-web-safe-title": "@evil.test" }))
      .not.toThrow();
    expect(client.buildUrl("/{brand-web-safe-title}.atom", { "brand-web-safe-title": "@evil.test" }).host)
      .toBe("channel4.com");
    expect(() => client.buildUrl("/search/{q}.atom", { q: "//evil.test/x" }))
      .toThrow("Path separator rejected");
    const url = client.buildUrl("/search/{q}.atom", { q: "the it crowd" });
    expect(url.host).toBe("channel4.com");
    expect(url.origin).toBe("https://channel4.com");
  });

  test("baseUrl with embedded credentials or a non-HTTP scheme is rejected", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const withCredentials = new OrchidClient({ baseUrl: "https://user:pass@channel4.com/pmlsd", fetch });
    await expect(withCredentials.aToZ()).rejects.toThrow("Credentials are not allowed in baseUrl");
    const fileScheme = new OrchidClient({ baseUrl: "file:///etc/passwd", fetch });
    await expect(fileScheme.aToZ()).rejects.toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  test("raw, encoded and backslash traversal are refused before fetching", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const client = new OrchidClient({ fetch });
    await expect(client.brand({ "brand-web-safe-title": "../../etc/passwd" }))
      .rejects.toThrow("Path separator rejected");
    await expect(client.collection({ collection_name: "..%2f..%2fadmin" }))
      .rejects.toThrow("Path traversal rejected");
    await expect(client.collection({ collection_name: "%2e%2e%2fadmin" }))
      .rejects.toThrow("Encoded path traversal rejected");
    await expect(client.programme({ "programme-id": "..\\..\\win" }))
      .rejects.toThrow("Path separator rejected");
    await expect(client.searchByTerm({ q: "a\u0000b" }))
      .rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ / constructor / prototype parameter keys are rejected", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const client = new OrchidClient({ fetch });
    await expect(client.aToZ(JSON.parse('{"__proto__":{"polluted":true}}') as object))
      .rejects.toThrow("Prototype pollution key rejected");
    await expect(client.aToZ(JSON.parse('{"constructor":{"prototype":{"x":1}}}') as object))
      .rejects.toThrow("Prototype pollution key rejected");
    const polluted = JSON.parse('{"prototype":{"polluted":true}}') as object;
    await expect(client.aToZ(polluted)).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("MCP handlers reject prototype pollution without calling the SDK", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("a_to_z", JSON.parse('{"__proto__":{"isAdmin":true}}'));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("header values containing CRLF or NUL are rejected", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const crlf = new OrchidClient({ fetch, headers: { "X-Api-Version": "1\r\nX-Injected: evil" } });
    await expect(crlf.aToZ()).rejects.toThrow("Invalid CRLF sequence");
    const nul = new OrchidClient({ fetch, headers: { "X-Api-Version": "1\u0000" } });
    await expect(nul.aToZ()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("header names outside the RFC token grammar are rejected", async () => {
    const { fetch, calls } = mockFetch(() => atom());
    const client = new OrchidClient({ fetch, headers: { "Bad Header: x": "1" } });
    await expect(client.aToZ()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a query parameter never reaches the URL", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/search.atom", { q: "crowd\r\nHost: evil.test" }))
      .toThrow("Invalid control character in query parameter");
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("very long parameters are rejected in bounded time", async () => {
    const client = new OrchidClient();
    const huge = "a".repeat(70_000);
    const started = Date.now();
    expect(() => client.buildUrl("/search.atom", { q: huge })).toThrow(/too long/);
    expect(() => client.buildUrl("/search/{q}.atom", { q: huge })).toThrow(/too long/);
    expect(() => client.buildUrl("/search.atom", { q: "a".repeat(70_000) })).toThrow(/too long/);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("deeply nested MCP input is rejected without recursion", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => atom()).fetch }));
    let nested: unknown = "x";
    for (let i = 0; i < 500; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("a_to_z", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Input nesting too deep");
  });

  test("oversized MCP string payloads are rejected by the schema", async () => {
    const tools = createMcpTools(createClient({ fetch: mockFetch(() => atom()).fetch }));
    const tool = tools.find((entry) => entry.name === "category");
    if (!tool) {
      throw new Error("category tool missing");
    }
    expect(tool.inputSchema.safeParse({ category: "a".repeat(5000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ category: "comedy" }).success).toBe(true);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("API key never appears in error messages or bodies", async () => {
    const secret = "SUPER_SECRET_KEY_123";
    const { fetch } = mockFetch(() => atom(`<error>bad key ${secret}</error>`, 401));
    const client = new OrchidClient({ fetch, apiKey: secret });
    const error = await client.categories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(error.body).not.toContain(secret);
      expect(error.body).toContain("[REDACTED]");
    }
  });

  test("network failures are wrapped without echoing the credential", async () => {
    const secret = "SUPER_SECRET_KEY_123";
    const fetchImpl: FetchLike = async (input) => {
      throw new Error(`connect ECONNREFUSED for ${String(input)}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: secret, maxRetries: 0 });
    const error = await client.categories().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }
  });

  test("redactSecrets masks apikey query values and bearer tokens", () => {
    const masked = redactSecrets("GET /x?apikey=abc123&y=1 Authorization: Bearer tok.en.value");
    expect(masked).not.toContain("abc123");
    expect(masked).not.toContain("tok.en.value");
    expect(masked).toContain("apikey=[REDACTED]");
    expect(masked).toContain("Bearer [REDACTED]");
  });

  test("concurrent requests share a single credential refresh", async () => {
    let resolutions = 0;
    const client = new OrchidClient({
      fetch: mockFetch(() => atom()).fetch,
      apiKeyProvider: async () => {
        resolutions += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return `rotated-${resolutions}`;
      },
    });
    const docs = await Promise.all([
      client.aToZ(),
      client.categories(),
      client.search({ q: "crowd" }),
      client.popularBrands(),
    ]);
    expect(docs.every((doc) => doc.status === 200)).toBe(true);
    expect(resolutions).toBe(1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: mockFetch(() => atom()).fetch,
      apiKeyProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-key";
      },
    });
    await expect(client.aToZ()).rejects.toThrow("refresh failed");
    const doc = await client.categories();
    expect(doc.status).toBe(200);
    expect(attempts).toBe(2);
  });
});
