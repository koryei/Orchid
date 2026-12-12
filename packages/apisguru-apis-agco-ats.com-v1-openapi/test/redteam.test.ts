import { describe, expect, it } from "bun:test";
import { ApiError, OrchidClient, TokenStore, createClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { assertNoPrototypePollution, assertSafePathValue } from "../src/security";

const BASE_URL = "https://api.example.com";
const TOKEN = "super-secret-token-value";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recorder(responder?: (request: Recorded, index: number) => Response) {
  const calls: Recorded[] = [];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(request);
    return responder ? responder(request, calls.length - 1) : Response.json({ ok: true });
  };
  return { fetchFn, calls };
}

describe("redteam: SSRF and origin override", () => {
  it("keeps the configured origin when a query value looks like a URL", () => {
    const client = createClient({ baseUrl: BASE_URL });
    const url = client.buildUrl("/api/v2/Brands", { next: "http://evil.example.com/steal", host: "evil.example.com" });
    expect(url.origin).toBe(BASE_URL);
    expect(url.searchParams.get("next")).toBe("http://evil.example.com/steal");
    expect(url.host).toBe("api.example.com");
  });

  it("refuses encoded separators that would escape the path", () => {
    const client = createClient({ baseUrl: BASE_URL });
    expect(() => client.buildUrl("/api/v2/%2f%2fevil.example.com")).toThrow("Unsafe encoded sequence");
    expect(() => client.buildUrl("/api/v2/..%5c..%5cevil")).toThrow();
  });

  it("refuses embedded credentials and non-http protocols", () => {
    const credentialed = createClient({ baseUrl: "https://user:pass@api.example.com" });
    expect(() => credentialed.buildUrl("/api/v2/Brands")).toThrow("credentials");
    const fileClient = createClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/api/v2/Brands")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  it("refuses dot segments, encoded dots and encoded slashes", async () => {
    const client = createClient({ baseUrl: BASE_URL });
    const attacks = ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fetc", "a%2Fb", "%252e%252e", "..\\windows"];
    for (const attack of attacks) {
      await expect(client.call("Bundles_GetBundle", { pathParams: { ID: attack } })).rejects.toThrow();
    }
    expect(() => client.buildUrl("/api/v2/Bundles/../Users")).toThrow("Path traversal blocked");
  });

  it("still accepts ordinary identifiers", () => {
    expect(assertSafePathValue("ID", "B-1_alpha.2")).toBe("B-1_alpha.2");
  });
});

describe("redteam: prototype pollution", () => {
  it("refuses polluted bodies before any request is sent", async () => {
    const { fetchFn, calls } = recorder();
    const client = createClient({ baseUrl: BASE_URL, fetch: fetchFn, maxRetries: 0 });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    await expect(client.call("Files_PostFile", { body: polluted })).rejects.toThrow("Unsafe object key");
    expect(calls.length).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("refuses constructor.prototype nesting and unsafe query names", async () => {
    const { fetchFn } = recorder();
    const client = createClient({ baseUrl: BASE_URL, fetch: fetchFn, maxRetries: 0 });
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    await expect(client.call("Files_PostFile", { body: nested })).rejects.toThrow("Unsafe object key");
    expect(() => client.buildUrl("/api/v2/Brands", { ["__proto__"]: "1" })).toThrow("Unsafe query parameter");
  });

  it("rejects polluted JSON responses", async () => {
    const { fetchFn } = recorder(() => new Response('{"__proto__":{"polluted":true}}', { status: 200 }));
    const client = createClient({ baseUrl: BASE_URL, fetch: fetchFn, maxRetries: 0 });
    await expect(client.call("Brands_Brands")).rejects.toBeInstanceOf(ApiError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("refuses polluted MCP tool bodies through the Zod schema", async () => {
    const server = createMcpServer(createClient({ baseUrl: BASE_URL }));
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    const result = await server.callTool("files_post_file", { pathParams: {}, body: polluted });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("Unsafe object key");
  });
});

describe("redteam: CRLF and header injection", () => {
  it("blocks CRLF in auth tokens and custom headers", async () => {
    const { fetchFn, calls } = recorder();
    const injected = createClient({
      baseUrl: BASE_URL,
      fetch: fetchFn,
      maxRetries: 0,
      token: "abc\r\nX-Evil: 1",
    });
    await expect(injected.call("Brands_Brands")).rejects.toThrow("Invalid CRLF sequence");
    const customHeader = createClient({
      baseUrl: BASE_URL,
      fetch: fetchFn,
      maxRetries: 0,
      headers: { "X-Trace": "ok\nSet-Cookie: evil=1" },
    });
    await expect(customHeader.call("Brands_Brands")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls.length).toBe(0);
  });

  it("blocks control characters in header values and names", async () => {
    const { fetchFn } = recorder();
    const valueClient = createClient({
      baseUrl: BASE_URL,
      fetch: fetchFn,
      maxRetries: 0,
      headers: { "X-Trace": "bad\u0000value" },
    });
    await expect(valueClient.call("Brands_Brands")).rejects.toThrow("control character");
    const nameClient = createClient({
      baseUrl: BASE_URL,
      fetch: fetchFn,
      maxRetries: 0,
      headers: { "X-Bad\r\nInjected": "1" },
    });
    await expect(nameClient.call("Brands_Brands")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: denial of service", () => {
  it("rejects deeply nested bodies quickly", () => {
    let deep = "1";
    for (let i = 0; i < 400; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const parsed = JSON.parse(deep) as unknown;
    const started = performance.now();
    expect(() => assertNoPrototypePollution(parsed)).toThrow("nesting too deep");
    expect(performance.now() - started).toBeLessThan(200);
  });

  it("rejects oversized path values and excessive query counts", () => {
    expect(() => assertSafePathValue("ID", "a".repeat(5_000))).toThrow("too long");
    const client = createClient({ baseUrl: BASE_URL });
    const query: Record<string, string> = {};
    for (let i = 0; i < 100; i += 1) {
      query[`p${i}`] = "x";
    }
    expect(() => client.buildUrl("/api/v2/Brands", query)).toThrow("Too many query parameters");
  });

  it("keeps MCP zod schemas linear on long strings and caps query size", () => {
    const server = createMcpServer(createClient({ baseUrl: BASE_URL }));
    const tool = server.tools.find((candidate) => candidate.name === "bundles_get_bundle");
    expect(tool).toBeDefined();
    const longValue = "a".repeat(100_000);
    const started = performance.now();
    const parsed = tool!.inputSchema.safeParse({ pathParams: { ID: longValue } });
    expect(performance.now() - started).toBeLessThan(500);
    expect(parsed.success).toBe(false);
    const manyQuery: Record<string, string> = {};
    for (let i = 0; i < 100; i += 1) {
      manyQuery[`q${i}`] = "x";
    }
    const queryResult = tool!.inputSchema.safeParse({ pathParams: { ID: "1" }, query: manyQuery });
    expect(queryResult.success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  it("never puts the token in an error message", async () => {
    const { fetchFn } = recorder(() => new Response(`denied for ${TOKEN}`, { status: 500 }));
    const client = createClient({ baseUrl: BASE_URL, fetch: fetchFn, maxRetries: 0, token: TOKEN });
    const failure = client.call("Brands_Brands");
    await expect(failure).rejects.toThrow("HTTP 500");
    await expect(failure).rejects.not.toThrow(TOKEN);
  });

  it("redacts the token from transport errors", async () => {
    const fetchFn = async (): Promise<Response> => {
      throw new Error(`connect failed with ${TOKEN}`);
    };
    const client = createClient({ baseUrl: BASE_URL, fetch: fetchFn, maxRetries: 0, token: TOKEN });
    const failure = client.call("Brands_Brands");
    await expect(failure).rejects.toThrow("[REDACTED]");
    await expect(failure).rejects.not.toThrow(TOKEN);
  });

  it("collapses concurrent refreshes into a single in-flight request", async () => {
    let issued = 0;
    const store = new TokenStore("old", async () => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `new-${issued}`;
    });
    const results = await Promise.all([store.refresh(), store.refresh(), store.refresh(), store.refresh()]);
    expect(issued).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(store.token).toBe("new-1");
  });

  it("refreshes once on concurrent 401 responses and retries with the new token", async () => {
    let issued = 0;
    const { fetchFn, calls } = recorder((request) =>
      request.headers.get("authorization") === "Bearer fresh"
        ? Response.json({ ok: true })
        : new Response("unauthorized", { status: 401 })
    );
    const client = new OrchidClient({
      baseUrl: BASE_URL,
      fetch: fetchFn,
      token: "stale",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.call("Brands_Brands"),
      client.call("Brands_Brands"),
      client.call("Brands_Brands"),
    ]);
    expect(issued).toBe(1);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(calls.filter((call) => call.headers.get("authorization") === "Bearer fresh").length).toBe(3);
  });

  it("surfaces a refresh failure without exposing the stale token", async () => {
    const { fetchFn } = recorder(() => new Response("unauthorized", { status: 401 }));
    const client = new OrchidClient({
      baseUrl: BASE_URL,
      fetch: fetchFn,
      token: TOKEN,
      maxRetries: 1,
      baseDelayMs: 1,
      refreshToken: async () => {
        throw new Error(`refresh rejected for ${TOKEN}`);
      },
    });
    const failure = client.call("Brands_Brands");
    await expect(failure).rejects.toThrow("[REDACTED]");
    await expect(failure).rejects.not.toThrow(TOKEN);
  });
});
