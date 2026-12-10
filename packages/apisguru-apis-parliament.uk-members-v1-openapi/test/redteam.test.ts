import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  redactSecrets,
  sanitizeHeader,
  stripDangerousKeys,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function spyFetch(respond: (url: URL, call: number) => Response = () => json({ value: "ok" })): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return respond(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SECRET = "sk-live-9f8e7d6c5b4a";

describe("redteam: SSRF and origin override", () => {
  test("blocks absolute URLs that escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://members-api.parliament.uk" });
    expect(() => client.buildUrl("https://169.254.169.254/latest/meta-data/")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.example/api/Members/1")).toThrow("SSRF blocked");
  });

  test("blocks protocol-relative and backslash origin overrides", () => {
    const client = new OrchidClient({ baseUrl: "https://members-api.parliament.uk" });
    expect(() => client.buildUrl("/\\evil.example/api/Members/1")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/api/Members/1", { redirect: "http://evil.example" })).not.toThrow();
    const url = client.buildUrl("/api/Members/1", { redirect: "http://evil.example" });
    expect(url.origin).toBe("https://members-api.parliament.uk");
  });

  test("rejects base URLs carrying embedded credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@members-api.parliament.uk" });
    expect(() => client.buildUrl("/api/Members/1")).toThrow("Credentials in URL are not allowed");
  });

  test("rejects an allowedOrigin that differs from the base origin", () => {
    expect(
      () =>
        new OrchidClient({
          baseUrl: "https://members-api.parliament.uk",
          allowedOrigin: "https://evil.example",
        })
    ).toThrow("allowedOrigin must match");
  });
});

describe("redteam: path traversal", () => {
  const payloads = [
    "../etc/passwd",
    "..%2f..%2fetc",
    "%2e%2e%2f%2e%2e%2fadmin",
    "%252e%252e%252fadmin",
    "..\\..\\windows",
    "a/b",
    "\u0000truncate",
  ];

  test("rejects every encoded traversal payload before any request is sent", async () => {
    const spy = spyFetch();
    const client = new OrchidClient({ fetch: spy.fetch });
    for (const payload of payloads) {
      const error = await client
        .browseLocation({ locationType: 1, locationName: payload })
        .then(() => null)
        .catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect((error as Error).message).toBe("Invalid path parameter");
    }
    expect(spy.calls).toHaveLength(0);
  });

  test("rejects oversized path parameters", async () => {
    const spy = spyFetch();
    const client = new OrchidClient({ fetch: spy.fetch });
    await expect(client.getMember(Number("1"))).resolves.toBeDefined();
    await expect(
      client.browseLocation({ locationType: 1, locationName: "a".repeat(1024) })
    ).rejects.toThrow("Path parameter too long");
    expect(spy.calls).toHaveLength(1);
  });

  test("keeps the resolved pathname inside the base path", async () => {
    const spy = spyFetch();
    const client = new OrchidClient({ fetch: spy.fetch, baseUrl: "https://example.test/root" });
    await client.getMember(42);
    expect(spy.calls[0]?.url.pathname).toBe("/root/api/Members/42");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__/constructor/prototype from parsed JSON responses", async () => {
    const spy = spyFetch(
      () =>
        new Response('{"value":{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":2}}', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new OrchidClient({ fetch: spy.fetch });
    const payload = (await client.getMember(1)) as { value: Record<string, unknown> };
    expect(payload.value.ok).toBe(2);
    expect(Object.keys(payload.value)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(payload.value)).toBe(Object.prototype);
  });

  test("rejects prototype-polluting query keys", () => {
    const client = new OrchidClient({ baseUrl: "https://members-api.parliament.uk" });
    expect(() => client.buildUrl("/api/Members/Search", { __proto__: "x" })).not.toThrow();
    expect(() => client.buildUrl("/api/Members/Search", { constructor: "x" })).toThrow(
      "Forbidden query parameter name"
    );
    expect(() => client.buildUrl("/api/Members/Search", { "a&b": "x" })).toThrow(
      "Forbidden query parameter name"
    );
  });

  test("MCP schemas reject prototype-polluting inputs without mutating Object.prototype", async () => {
    const spy = spyFetch();
    const tools = createMcpTools(new OrchidClient({ fetch: spy.fetch }));
    const search = tools.find((entry) => entry.name === "search_members");
    if (!search) {
      throw new Error("search_members tool missing");
    }
    const hostile = JSON.parse('{"__proto__":{"isAdmin":true},"Name":"x"}') as unknown;
    const result = await search.handler(hostile);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(spy.calls).toHaveLength(0);
  });

  test("stripDangerousKeys keeps ordinary nested data intact", () => {
    const input = { a: 1, b: { c: [1, 2, { d: "e" }] } };
    expect(stripDangerousKeys(input)).toEqual(input);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, LF and NUL in header values", () => {
    expect(() => sanitizeHeader("X-Test", "a\r\nSet-Cookie: evil=1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeader("X-Test", "a\nb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeader("X-Test", "a\u0000b")).toThrow("Invalid control character");
  });

  test("rejects header names with separators or forbidden prototypes", () => {
    expect(() => sanitizeHeader("X Test", "v")).toThrow("Invalid header name");
    expect(() => sanitizeHeader("X-Test:inject", "v")).toThrow("Invalid header name");
    expect(() => sanitizeHeader("constructor", "v")).toThrow("Invalid header name");
  });

  test("rejects CRLF inside an access token before it reaches the Authorization header", async () => {
    const spy = spyFetch();
    const tools = createMcpTools(new OrchidClient({ fetch: spy.fetch, accessToken: `abc\r\nX-Evil: 1` }));
    const tool = tools.find((entry) => entry.name === "get_member");
    if (!tool) {
      throw new Error("get_member tool missing");
    }
    const result = await tool.handler({ id: 1 });
    expect(result.isError).toBe(true);
    expect(spy.calls).toHaveLength(0);
  });

  test("rejects control characters inside the request path", () => {
    const client = new OrchidClient({ baseUrl: "https://members-api.parliament.uk" });
    expect(() => client.buildUrl("/api/Members/1\r\nHost: evil")).toThrow("Invalid characters in request path");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects deeply nested MCP input without a stack overflow", async () => {
    const spy = spyFetch();
    const tools = createMcpTools(new OrchidClient({ fetch: spy.fetch }));
    const tool = tools.find((entry) => entry.name === "search_members");
    if (!tool) {
      throw new Error("search_members tool missing");
    }
    let nested: unknown = "leaf";
    for (let depth = 0; depth < 5_000; depth += 1) {
      nested = { child: nested };
    }
    const result = await tool.handler(nested);
    expect(result.isError).toBe(true);
    expect(spy.calls).toHaveLength(0);
  });

  test("rejects oversized text fields in constant time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "search_members");
    if (!tool) {
      throw new Error("search_members tool missing");
    }
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ Name: "a".repeat(2_000_000) });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("rejects oversized id arrays", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_member_history");
    if (!tool) {
      throw new Error("get_member_history tool missing");
    }
    const ids = Array.from({ length: 5_000 }, (_value, index) => index + 1);
    expect(tool.inputSchema.safeParse({ ids }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ids: [1, 2] }).success).toBe(true);
  });

  test("refuses responses larger than the configured limit", async () => {
    const spy = spyFetch(() => new Response("x".repeat(2048), { status: 200 }));
    const client = new OrchidClient({ fetch: spy.fetch, maxResponseBytes: 1024 });
    await expect(client.listPolicyInterests()).rejects.toThrow("Response body too large");
  });

  test("refuses oversized error bodies declared by Content-Length", async () => {
    const spy = spyFetch(
      () =>
        new Response("y".repeat(4096), {
          status: 500,
          headers: { "Content-Length": "4096", "Content-Type": "application/json" },
        })
    );
    const client = new OrchidClient({ fetch: spy.fetch, maxResponseBytes: 512, maxRetries: 0 });
    await expect(client.listPolicyInterests()).rejects.toThrow("Response body too large");
  });

  test("MCP error text is truncated instead of echoing an unbounded body", async () => {
    const spy = spyFetch(() => json({ message: "z".repeat(4096) }, 500));
    const server = createMcpServer(new OrchidClient({ fetch: spy.fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_policy_interests", {});
    expect(failure.isError).toBe(true);
    expect((failure.content[0]?.text ?? "").length).toBeLessThanOrEqual(600);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redacts bearer tokens from HTTP error messages", async () => {
    const spy = spyFetch(() => json({ message: `token ${SECRET} rejected` }, 401));
    const client = new OrchidClient({ fetch: spy.fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.getMember(1).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = (error as Error).message;
    expect(message).not.toContain(SECRET);
    expect(message).toContain("HTTP 401");
  });

  test("redacts secrets from error response bodies", async () => {
    const spy = spyFetch(() => json({ error: "invalid", access_token: SECRET, echo: `Bearer ${SECRET}` }, 403));
    const client = new OrchidClient({ fetch: spy.fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.getMember(1).catch((err: unknown) => err);
    const body = JSON.stringify((error as { body: unknown }).body);
    expect(body).not.toContain(SECRET);
    expect(body).toContain("[REDACTED]");
  });

  test("redacts secrets from network failures surfaced to the caller", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`connect failed for Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: SECRET, maxRetries: 0 });
    const error = await client.getMember(1).catch((err: unknown) => err);
    expect((error as Error).message).not.toContain(SECRET);
    expect((error as Error).message).toContain("[REDACTED]");
  });

  test("redactSecrets scrubs known secrets and any bearer credential", () => {
    expect(redactSecrets(`a ${SECRET} b`, [SECRET])).toBe("a [REDACTED] b");
    expect(redactSecrets("Authorization: Bearer abcdef123456")).toBe("Authorization: Bearer [REDACTED]");
  });

  test("concurrent calls share one token refresh (single flight)", async () => {
    const spy = spyFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: spy.fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return SECRET;
      },
    });
    await Promise.all([client.getMember(1), client.getMember(2), client.getMember(3), client.getMember(4)]);
    expect(refreshes).toBe(1);
    expect(spy.calls).toHaveLength(4);
    for (const call of spy.calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
    }
  });

  test("a rejected refresh is not cached and is retried by the next caller", async () => {
    const spy = spyFetch();
    let attempts = 0;
    const client = new OrchidClient({
      fetch: spy.fetch,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh rejected");
        }
        return SECRET;
      },
      maxRetries: 0,
    });
    await expect(client.getMember(1)).rejects.toThrow("refresh rejected");
    await expect(client.getMember(2)).resolves.toBeDefined();
    expect(attempts).toBe(2);
    expect(spy.calls).toHaveLength(1);
    expect(spy.calls[0]?.headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
  });

  test("does not leak the token into MCP tool error results", async () => {
    const spy = spyFetch(() => json({ message: `bad token ${SECRET}` }, 401));
    const server = createMcpServer(new OrchidClient({ fetch: spy.fetch, accessToken: SECRET, maxRetries: 0 }));
    const failure = await server.callTool("get_member", { id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text ?? "").not.toContain(SECRET);
  });
});
