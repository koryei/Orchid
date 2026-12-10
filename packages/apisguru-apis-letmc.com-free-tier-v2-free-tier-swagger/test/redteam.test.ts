import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  assertSafeKey,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathParam,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://live-api.letmc.com";

describe("red-team: SSRF and origin override", () => {
  test("rejects protocol-relative paths that retarget the request host", () => {
    const client = new OrchidClient({ shortName: "acme" });
    expect(() => client.buildUrl("//evil.test/v2/tier1/{shortName}/company", { shortName: "acme" })).toThrow(
      "URL path escaped the API prefix (SSRF blocked)"
    );
    const backslash = new OrchidClient({ shortName: "acme" });
    expect(() => backslash.buildUrl("/v2/tier1/{shortName}/company", { shortName: "..\\..\\admin" })).toThrow(
      "Illegal character sequence"
    );
  });

  test("host-override payloads are percent-encoded and stay on the API origin", () => {
    const client = new OrchidClient({ shortName: "acme" });
    const atUrl = client.buildUrl("/v2/tier1/{shortName}/company", { shortName: "@evil.test" });
    expect(atUrl.origin).toBe(BASE);
    expect(atUrl.pathname).toBe("/v2/tier1/%40evil.test/company");
    const queryUrl = client.buildUrl("/v2/tier1/{shortName}/company", { shortName: "acme?next=https://evil.test" });
    expect(queryUrl.origin).toBe(BASE);
    expect(queryUrl.search).toBe("");
  });

  test("rejects embedded credentials, relative paths and non-http protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@live-api.letmc.com" })).toThrow(
      "baseUrl must not embed credentials"
    );
    const client = new OrchidClient({ shortName: "acme" });
    expect(() => client.buildUrl("v2/tier1/{shortName}/company", { shortName: "acme" })).toThrow(
      "Endpoint path must be absolute"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc", shortName: "acme" });
    expect(() => fileClient.buildUrl("/v2/tier1/{shortName}/company", { shortName: "acme" })).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red-team: path traversal", () => {
  test("blocks raw and percent-encoded traversal sequences", () => {
    expect(() => sanitizePathParam("../../../etc/passwd")).toThrow("Illegal character sequence");
    expect(() => sanitizePathParam("%2e%2e%2f%2e%2e%2fetc")).toThrow("Illegal character sequence");
    expect(() => sanitizePathParam("%252e%252e%252f")).toThrow("Illegal character sequence");
    expect(() => sanitizePathParam("..%5c..%5cwindows")).toThrow("Illegal character sequence");
    expect(() => sanitizePathParam("id\u0000suffix")).toThrow("Illegal character sequence");
  });

  test("encodes encoded slashes and rejects oversized identifiers", () => {
    expect(sanitizePathParam("a/b")).toBe("a%2Fb");
    expect(sanitizePathParam("a%2Fb")).toBe("a%252Fb");
    expect(sanitizePathParam("plain-id")).toBe("plain-id");
    expect(() => sanitizePathParam("x".repeat(513))).toThrow("maximum length");
    expect(() => sanitizePathParam("")).toThrow("non-empty string");
    expect(sanitizePathParam("%zz")).toBe("%25zz");
  });

  test("the SDK never issues a traversing request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ OID: "p1" }));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    await client.getProperty("block/room");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v2/tier1/acme/property/properties/block%2Froom");
    await expect(client.getPhoto("%2e%2e%2fadmin")).rejects.toThrow("Illegal character sequence");
    expect(calls).toHaveLength(1);
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects unsafe parameter names in queries", () => {
    expect(() => assertSafeKey("__proto__")).toThrow("Unsafe parameter name");
    expect(() => assertSafeKey("constructor")).toThrow("Unsafe parameter name");
    expect(() => assertSafeKey("prototype")).toThrow("Unsafe parameter name");
    expect(() => assertSafeKey("offset")).not.toThrow();
    const client = new OrchidClient({ shortName: "acme" });
    expect(() =>
      client.buildUrl("/v2/tier1/{shortName}/company", { shortName: "acme" }, JSON.parse('{"__proto__":"polluted"}'))
    ).toThrow("Unsafe parameter name");
  });

  test("detects __proto__ keys inside parsed JSON payloads without polluting prototypes", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => assertSafePayload(hostile)).toThrow("Unsafe parameter name");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluted response bodies from the upstream API", async () => {
    const { fetch } = mockFetch(() => new Response('{"constructor":{"prototype":{"isAdmin":true}}}', { status: 200 }));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Unsafe response payload");
    }
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("MCP handlers reject polluted tool inputs", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, shortName: "acme" }));
    const tool = tools.find((entry) => entry.name === "get_area");
    if (!tool) {
      throw new Error("get_area tool missing");
    }
    const result = await tool.handler(JSON.parse('{"areaID":"a1","__proto__":{"x":1}}'));
    expect(result.isError).toBe(true);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF and NUL sequences in header values", () => {
    expect(() => sanitizeHeaderValue("key\r\nX-Injected: 1")).toThrow("Invalid CRLF");
    expect(() => sanitizeHeaderValue("key\n")).toThrow("Invalid CRLF");
    expect(() => sanitizeHeaderValue("key\u0000")).toThrow("Invalid CRLF");
    expect(sanitizeHeaderValue("clean-value")).toBe("clean-value");
  });

  test("the client refuses to send injected auth or custom headers", async () => {
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      shortName: "acme",
      apiKey: "key\r\nX-Admin: true",
      maxRetries: 0,
    });
    await expect(injected.getCompany()).rejects.toThrow("Invalid CRLF");
    const headerInjected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      shortName: "acme",
      headers: { "X-Trace": "ok\r\nSet-Cookie: a=b" },
      maxRetries: 0,
    });
    await expect(headerInjected.getCompany()).rejects.toThrow("Invalid CRLF");
    const badName = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      shortName: "acme",
      headers: { "X-Bad\r\nName": "v" },
      maxRetries: 0,
    });
    await expect(badName.getCompany()).rejects.toThrow("Invalid header name");
  });
});

describe("red-team: ReDoS and payload denial-of-service", () => {
  test("rejects oversized and deeply nested tool inputs", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, shortName: "acme" }));
    const tool = tools.find((entry) => entry.name === "get_tenancy");
    if (!tool) {
      throw new Error("get_tenancy tool missing");
    }
    const oversized = await tool.handler({ tenancyID: "a".repeat(100_000) });
    expect(oversized.isError).toBe(true);
    let nested: unknown = { tenancyID: "t1" };
    for (let depth = 0; depth < 64; depth += 1) {
      nested = { tenancyID: "t1", child: nested };
    }
    const deep = await tool.handler(nested);
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("maximum nesting depth");
  });

  test("every MCP schema bounds string identifiers and rejects unknown keys", () => {
    expect(MCP_TOOLS).toHaveLength(43);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: "x" }).success).toBe(false);
    }
    const area = MCP_TOOLS.find((tool) => tool.name === "get_area");
    if (!area) {
      throw new Error("get_area tool missing");
    }
    expect(area.inputSchema.safeParse({ areaID: "a".repeat(10_000) }).success).toBe(false);
    expect(area.inputSchema.safeParse({ areaID: "a1" }).success).toBe(true);
  });
});

describe("red-team: auth token leakage and refresh races", () => {
  test("redacts credentials from error text", () => {
    expect(redactSecrets("ApiKey: super-secret-value")).toBe("ApiKey: [REDACTED]");
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).toBe("Authorization: Bearer [REDACTED]");
    expect(redactSecrets("Authorization: Basic dXNlcjpwYXNz")).toBe("Authorization: Basic [REDACTED]");
    expect(redactSecrets("plain message")).toBe("plain message");
  });

  test("concurrent requests share a single API key refresh", async () => {
    let refreshes = 0;
    let release: (key: string) => void = () => undefined;
    const pending = new Promise<string>((resolve) => {
      release = resolve;
    });
    const { fetch, calls } = mockFetch(() => json({ ShortName: "acme" }));
    const client = new OrchidClient({
      fetch,
      shortName: "acme",
      apiKeyProvider: async () => {
        refreshes += 1;
        return pending;
      },
    });
    const inFlight = Promise.all([client.getCompany(), client.getCompany(), client.getCompany()]);
    release("fresh-key");
    await inFlight;
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("ApiKey") === "fresh-key")).toBe(true);
    client.invalidateApiKey();
    await client.getCompany();
    expect(refreshes).toBe(2);
  });

  test("a failing refresh is surfaced without leaking the provider secret", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      shortName: "acme",
      apiKeyProvider: async () => {
        throw new Error("refresh failed for token super-secret-token");
      },
      maxRetries: 0,
    });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("API key refresh failed");
      expect(error.message).not.toContain("super-secret-token");
    }
  });

  test("MCP tool errors never echo the API key", async () => {
    const failingFetch: FetchLike = async () => {
      throw new Error("network down for ApiKey: leaked-secret");
    };
    const server = createMcpServer(new OrchidClient({ fetch: failingFetch, shortName: "acme", maxRetries: 0 }));
    const result = await server.callTool("get_company", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("leaked-secret");
    expect(result.content[0]?.text).toContain("[REDACTED]");
  });
});
