import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  redactPayload,
  redactSecrets,
  sanitizePayload,
  type FetchLike,
} from "../src/client";
import { TokenRefresher } from "../src/auth";
import { createMcpServer, inspectToolInput } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SECRET = "super-secret-token-value";

describe("SSRF and origin override", () => {
  test("path parameter cannot escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.ecota.co/v2" });
    const attempts = ["https://evil.test", "//evil.test/steal", "/\\evil.test", "evil.test"];
    for (const attempt of attempts) {
      const url = client.buildUrl("/products/{id}", { id: attempt });
      expect(url.origin).toBe("https://api.ecota.co");
      expect(url.hostname).toBe("api.ecota.co");
      expect(url.pathname.startsWith("/v2/products/")).toBe(true);
    }
  });

  test("rejects a template that starts with an absolute URL", () => {
    const client = new OrchidClient({ baseUrl: "https://api.ecota.co/v2" });
    expect(() => client.buildUrl("https://evil.test/collect")).toThrow("Absolute URL injection blocked");
    expect(() => client.buildUrl("//evil.test/collect")).toThrow("Absolute URL injection blocked");
  });

  test("rejects credential-bearing base URLs and non-http protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@evil.test" }).buildUrl("/products")).toThrow(
      "Credentials are not allowed in the base URL"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/products")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/products")).toThrow(
      "Unsupported protocol"
    );
  });

  test("the request always targets the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://api.ecota.co/v2" });
    expect(() => client.buildUrl("/products/{id}", { id: "https://evil.test/x" })).not.toThrow();
    await client.getProduct(1);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://api.ecota.co");
  });
});

describe("path traversal", () => {
  test("raw, encoded and backslash traversal payloads are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://api.ecota.co/v2" });
    const payloads = [
      "../../admin",
      "..%2f..%2fadmin",
      "%2e%2e%2fadmin",
      "..\\..\\admin",
      "1%00",
      "1\r\nX-Injected: 1",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/rides/{id}", { id: payload })).toThrow(
        "Path traversal blocked in path parameter"
      );
    }
  });

  test("a legitimate numeric id still renders", () => {
    const client = new OrchidClient({ baseUrl: "https://api.ecota.co/v2" });
    expect(new URL(client.buildUrl("/rides/{id}", { id: 42 })).pathname).toBe("/v2/rides/42");
  });

  test("the SDK refuses traversal before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getRide("1/../../accounts" as unknown as number)).rejects.toThrow(
      "Path traversal blocked"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("prototype pollution", () => {
  test("dangerous keys are stripped from a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"payment":{"__proto__":{"isAdmin":true},"amount":10}}');
    await client.reserveRide(1, polluted);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.prototype.hasOwnProperty.call(sent.payment, "__proto__")).toBe(false);
    expect(sent.payment.amount).toBe(10);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("constructor.prototype payloads are neutralised and arrays keep their shape", () => {
    const payload = JSON.parse('{"a":[{"constructor":{"prototype":{"polluted":1}}},{"safe":2}]}');
    const clean = sanitizePayload(payload) as { a: Record<string, unknown>[] };
    expect(clean.a[0]).toEqual({});
    expect(clean.a[1]).toEqual({ safe: 2 });
    expect(Array.isArray(clean.a)).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query parameters with polluting keys are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://api.ecota.co/v2" });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/products", {}, query)).toThrow(
      "Prototype pollution blocked in query parameter"
    );
  });

  test("the MCP input inspector rejects polluting tool input", async () => {
    expect(inspectToolInput(JSON.parse('{"__proto__":{"x":1}}'))).toBe(
      "Prototype pollution key rejected"
    );
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool(
      "reserve_ride",
      JSON.parse('{"id":1,"constructor":{"prototype":{}}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Prototype pollution key rejected");
  });
});

describe("CRLF and header injection", () => {
  test("configured headers with CRLF are refused", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.listProducts()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("Accept and Accept-Language cannot inject headers", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.listProducts({ accept: "application/json\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    await expect(client.listProducts({ acceptLanguage: "en\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("the MCP accept header schema rejects CRLF before the SDK runs", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_products", { accept: "application/json\r\nX-Evil: 1" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS and payload denial of service", () => {
  test("oversized strings and deeply nested input are rejected fast", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const started = Date.now();
    const oversized = await server.callTool("autocomplete_places", { search: "a".repeat(5_000) });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toBe("Input string exceeds the size limit");

    let deep: unknown = 1;
    for (let i = 0; i < 5_000; i += 1) {
      deep = { nested: deep };
    }
    const deepResult = await server.callTool("reserve_ride", { id: 1, payment: deep });
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toBe("Input nesting is too deep");
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("the search schema caps length so a hostile pattern cannot backtrack", () => {
    const tools = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch })).listTools();
    const tool = tools.find((entry) => entry.name === "autocomplete_places");
    if (!tool) {
      throw new Error("autocomplete_places tool missing");
    }
    expect(tool.inputSchema.safeParse({ search: "a".repeat(1_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ search: "Brussels" }).success).toBe(true);
  });

  test("an oversized HTTP response body is refused", async () => {
    const huge = new Response("x".repeat(1_000_001), { status: 200 });
    const client = new OrchidClient({ fetch: async () => huge, maxRetries: 0 });
    await expect(client.listProducts()).rejects.toThrow("Response body exceeds the size limit");
  });

  test("payload depth limits are enforced by sanitizePayload", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(() => sanitizePayload(deep)).toThrow("Payload nesting too deep");
  });
});

describe("token leakage and refresh races", () => {
  test("API errors never echo a token or password", async () => {
    const { fetch } = mockFetch(() =>
      json({ auth_token: SECRET, password: SECRET, message: `bad token: ${SECRET}` }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.signIn({ email: "a@b.co", password: SECRET }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const text = error instanceof Error ? error.message : "";
    expect(text).not.toContain(SECRET);
    const body = error instanceof Error && "body" in error ? (error as { body: unknown }).body : null;
    expect(JSON.stringify(body)).not.toContain(SECRET);
  });

  test("redaction helpers scrub credential-shaped text and fields", () => {
    const scrubbed = redactSecrets(`authorization: Bearer ${SECRET}`);
    expect(scrubbed).not.toContain(SECRET);
    const payload = redactPayload({ user: { auth_token: SECRET, email: "a@b.co" } }) as {
      user: Record<string, unknown>;
    };
    expect(payload.user.auth_token).toBe("[REDACTED]");
    expect(payload.user.email).toBe("a@b.co");
  });

  test("concurrent refreshes are coalesced into a single request", async () => {
    let requests = 0;
    const refresher = new TokenRefresher({
      initialToken: "stale",
      refresh: async () => {
        requests += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `fresh-${requests}`;
      },
    });
    const results = await Promise.all([
      refresher.refresh(),
      refresher.refresh(),
      refresher.refresh(),
      refresher.refresh(),
    ]);
    expect(requests).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(refresher.current).toBe("fresh-1");
    expect(refresher.refreshCount).toBe(1);
  });

  test("a failed refresh never leaks the token and can be retried", async () => {
    let attempt = 0;
    const refresher = new TokenRefresher({
      initialToken: SECRET,
      refresh: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error(`refresh rejected for ${SECRET}`);
        }
        return "recovered";
      },
    });
    const failure = await refresher.refresh().catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    expect(failure instanceof Error ? failure.message : "").not.toContain(SECRET);
    await expect(refresher.refresh()).resolves.toBe("recovered");
  });
});
