import { describe, expect, test } from "bun:test";
import {
  MariaDBClient,
  isUnsafeKey,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeValue,
  type FetchLike,
  type QueryValue,
  type ServerForCreate,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";
const TOKEN = "tok-live-abc123";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: () => Response): { fetch: FetchLike; calls: Recorded[] } {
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
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nest(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

describe("red team: SSRF and origin override", () => {
  test("hostile paths cannot override the management origin", () => {
    const client = new MariaDBClient({ token: TOKEN });
    const protocolRelative = client.buildUrl("//evil.test/steal");
    expect(protocolRelative.origin).toBe("https://management.azure.com");
    expect(protocolRelative.hostname).toBe("management.azure.com");

    const absolute = client.buildUrl("/https://evil.test/steal");
    expect(absolute.origin).toBe("https://management.azure.com");

    const backslashes = client.buildUrl("/\\\\evil.test/steal");
    expect(backslashes.origin).toBe("https://management.azure.com");
  });

  test("non-http base URLs are refused before any request is built", () => {
    expect(() => new MariaDBClient({ baseUrl: "ftp://evil.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new MariaDBClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red team: path traversal", () => {
  test("dot segments, encoded slashes and CRLF are rejected in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MariaDBClient({ fetch, maxRetries: 0 });
    await expect(client.getServer(SUBSCRIPTION, "..", SERVER)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getServer(SUBSCRIPTION, "../admin", SERVER)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getServer(SUBSCRIPTION, "..%2fadmin", SERVER)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getServer(SUBSCRIPTION, "a\\b", SERVER)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getServer(SUBSCRIPTION, "x\r\nInjected: 1", SERVER)).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });

  test("pre-encoded traversal payloads are neutralised by double encoding", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MariaDBClient({ fetch, maxRetries: 0 });
    await client.getServer(SUBSCRIPTION, "%2e%2e", SERVER);
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).not.toContain("..");
    expect(pathname).toContain("%252e%252e");
    expect(calls[0]?.url.startsWith("https://management.azure.com/")).toBe(true);
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ and constructor.prototype are dropped from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SERVER }, 201));
    const client = new MariaDBClient({ fetch, maxRetries: 0 });
    const poisoned = JSON.parse(
      '{"location":"westus","properties":{"createMode":"Default"},' +
        '"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}'
    ) as unknown as ServerForCreate;
    await client.createServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER, poisoned);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent, "constructor")).toBe(false);
    expect(sent.location).toBe("westus");
  });

  test("polluting keys are stripped recursively and rejected in query strings", () => {
    const sanitized = sanitizeValue(
      JSON.parse('{"constructor":{"prototype":{"polluted":"yes"}},"safe":1}')
    ) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sanitized, "constructor")).toBe(false);
    expect(sanitized.safe).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const client = new MariaDBClient();
    const query = JSON.parse('{"__proto__":"polluted"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers", query)).toThrow(
      "Unsafe query parameter name rejected"
    );
    expect(isUnsafeKey("__proto__")).toBe(true);
    expect(isUnsafeKey("prototype")).toBe(true);
    expect(isUnsafeKey("api-version")).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("header values, header names and bearer tokens reject CRLF", async () => {
    expect(() => sanitizeHeaderValue("ok\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("ok\u0000")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderName("X Bad")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Evil:1")).toThrow("Invalid header name");

    const { fetch } = mockFetch(() => json({}));
    const injectedHeader = new MariaDBClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Test": "ok\r\nX-Evil: 1" },
    });
    await expect(injectedHeader.listOperations()).rejects.toThrow(/Invalid CRLF sequence/);

    const injectedToken = new MariaDBClient({
      fetch,
      maxRetries: 0,
      token: "abc\r\nX-Evil: 1",
    });
    await expect(injectedToken.listOperations()).rejects.toThrow(/Invalid CRLF sequence/);
  });
});

describe("red team: payload denial of service", () => {
  test("deep nesting, huge arrays and oversized strings are bounded", async () => {
    expect(() => sanitizeValue(nest(100))).toThrow("Payload nesting depth exceeded");
    expect(() => sanitizeValue(Array.from({ length: 30_000 }, (_, index) => index))).toThrow(
      "Payload too large"
    );
    expect(() => sanitizeValue("a".repeat(9 * 1024 * 1024))).toThrow("Payload too large");

    const { fetch } = mockFetch(() => json({}));
    const client = new MariaDBClient({ fetch, maxRetries: 0 });
    await expect(
      client.createServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER, nest(100) as unknown as ServerForCreate)
    ).rejects.toThrow("Payload nesting depth exceeded");
  });

  test("MCP schemas are strict and refuse nested or unexpected input", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "databases_create_or_update");
    expect(tool).toBeDefined();
    if (!tool) {
      throw new Error("databases_create_or_update tool missing");
    }
    const base = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: "db1",
    };
    const nested = JSON.parse('{"properties":{"charset":{"a":{"b":{"c":1}}}}}') as unknown;
    expect(tool.inputSchema.safeParse({ ...base, body: nested }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, body: {}, extra: true }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...base, body: { properties: { charset: "utf8" } } }).success
    ).toBe(true);

    const result = await tool.handler({ ...base, body: nest(50) });
    expect(result.isError).toBe(true);
  });
});

describe("red team: credential leakage and OAuth races", () => {
  test("bearer tokens never appear in error messages", async () => {
    const leaking: FetchLike = async () => {
      throw new Error(`upstream rejected credential ${TOKEN}`);
    };
    const client = new MariaDBClient({ fetch: leaking, token: TOKEN, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[redacted]");
    }

    const failing = mockFetch(() => json({ error: `bad token ${TOKEN}` }, 500));
    const httpClient = new MariaDBClient({ fetch: failing.fetch, token: TOKEN, maxRetries: 0 });
    const httpError = await httpClient.listOperations().catch((err: unknown) => err);
    expect(httpError instanceof Error).toBe(true);
    if (httpError instanceof Error) {
      expect(httpError.message).not.toContain(TOKEN);
    }
    expect(redactSecret(`token ${TOKEN}`, TOKEN)).toBe("token [redacted]");
    expect(redactSecret("nothing to hide", TOKEN)).toBe("nothing to hide");
  });

  test("concurrent requests share exactly one OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MariaDBClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 5 }, () => client.listOperations()));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
