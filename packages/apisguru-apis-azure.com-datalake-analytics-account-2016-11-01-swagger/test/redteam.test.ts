import { describe, expect, test } from "bun:test";
import {
  DataLakeAnalyticsClient,
  encodeSegment,
  redactSecrets,
  sanitizeJson,
  type FetchLike,
} from "../src/client";
import { guardInput } from "../src/security";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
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

const SUBSCRIPTION = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const GROUP = "contosorg";
const ACCOUNT = "contosoadla";
const TOKEN = "eyJhbGciOiJIUzI1NiJ9.super-secret-signature";

describe("red team: SSRF and origin override", () => {
  test("rejects credential-embedded, non-HTTP and script base URLs", () => {
    expect(() => new DataLakeAnalyticsClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new DataLakeAnalyticsClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new DataLakeAnalyticsClient({ baseUrl: "javascript:alert(1)" })).toThrow("Unsupported protocol");
  });

  test("hostile path parameters cannot retarget the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const client = new DataLakeAnalyticsClient({ fetch });
    await client.getAccount(SUBSCRIPTION, GROUP, "evil.test:8080@attacker.test");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toContain("evil.test%3A8080%40attacker.test");
    expect(() => encodeSegment("accountName", "evil\\@attacker.test")).toThrow("Path traversal segment rejected");
  });
});

describe("red team: path traversal", () => {
  test("rejects dot segments, separators and control characters in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new DataLakeAnalyticsClient({ fetch });
    const hostile = ["..", ".", "../subscriptions", "..\\..\\windows", "a/b", "a\\b", "a\u0000b", "a\nb"];
    for (const value of hostile) {
      await expect(client.getAccount(SUBSCRIPTION, GROUP, value)).rejects.toThrow();
    }
  });

  test("percent-encoded traversal is double-encoded and stays inside the template segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const client = new DataLakeAnalyticsClient({ fetch });
    await client.getAccount(SUBSCRIPTION, GROUP, "%2e%2e%2f%2e%2e%2fadmin");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toContain("%252e%252e%252f");
    expect(pathname.split("/").includes("..")).toBe(false);
    expect(pathname.includes("%2e%2e/")).toBe(false);
  });
});

describe("red team: prototype pollution", () => {
  test("drops __proto__/constructor keys from hostile JSON responses", async () => {
    const hostile = JSON.parse('{"name":"acct","__proto__":{"polluted":"yes"},"constructor":{"polluted":"yes"}}');
    const { fetch } = mockFetch(() => json(hostile));
    const client = new DataLakeAnalyticsClient({ fetch });
    const account = await client.getAccount(SUBSCRIPTION, GROUP, ACCOUNT);
    const record = account as unknown as Record<string, unknown>;
    expect(record.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(record, "__proto__")).toBe(false);
  });

  test("sanitizes request bodies and rejects polluting MCP tool input", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const client = new DataLakeAnalyticsClient({ fetch });
    const body = JSON.parse('{"tags":{"a":"b"},"__proto__":{"polluted":"yes"}}');
    await client.updateAccount(SUBSCRIPTION, GROUP, ACCOUNT, body);
    expect(calls[0]?.body).toBe('{"tags":{"a":"b"}}');

    const server = createMcpServer(client);
    const result = await server.callTool(
      "accounts_update",
      JSON.parse(
        `{"subscriptionId":"${SUBSCRIPTION}","resourceGroupName":"${GROUP}","accountName":"${ACCOUNT}","body":{"__proto__":{"polluted":"yes"}}}`
      )
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sanitizeJson(JSON.parse('{"constructor":{"x":1},"ok":true}'))).toEqual({ ok: true });
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in tokens, api-version, header names and header values", () => {
    expect(() => new DataLakeAnalyticsClient({ token: "abc\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new DataLakeAnalyticsClient({ apiVersion: "2016-11-01\nSet-Cookie: x=1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new DataLakeAnalyticsClient({ headers: { "X-Trace": "a\r\nX-Injected: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new DataLakeAnalyticsClient({ headers: { "X Bad Name": "a" } })).toThrow("Invalid header name");
  });

  test("mutating the caller header map after construction cannot inject headers", async () => {
    const headers: Record<string, string> = { "X-Trace": "clean" };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new DataLakeAnalyticsClient({ fetch, headers });
    headers["X-Trace"] = "evil\r\nX-Injected: 1";
    await client.listOperations();
    expect(calls[0]?.headers.get("X-Trace")).toBe("clean");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("red team: ReDoS and denial of service", () => {
  test("bounds oversized and deeply nested MCP input without stack exhaustion", () => {
    expect(guardInput({ subscriptionId: "s".repeat(70_000) })).toBe("MCP input payload is too large");
    let deep: unknown = "leaf";
    for (let i = 0; i < 20_000; i += 1) {
      deep = [deep];
    }
    expect(guardInput(deep)).toBe("MCP input exceeds maximum nesting depth");
    expect(guardInput({ subscriptionId: SUBSCRIPTION })).toBeNull();
  });

  test("schema length caps and long hostile strings are handled in linear time", async () => {
    const tools = createMcpTools(new DataLakeAnalyticsClient({ fetch: mockFetch(() => json({})).fetch }));
    const listAccounts = tools.find((tool) => tool.name === "accounts_list");
    if (!listAccounts) {
      throw new Error("accounts_list tool missing");
    }
    expect(listAccounts.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, filter: "a".repeat(2000) }).success).toBe(
      false
    );
    const hostile = `${"a".repeat(100_000)}${"\r\n".repeat(1_000)}`;
    const started = performance.now();
    redactSecrets(`Bearer ${hostile}`);
    guardInput({ subscriptionId: hostile });
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("red team: token leakage and refresh race", () => {
  test("redacts bearer credentials from transport and MCP error surfaces", async () => {
    const leaking: FetchLike = async () => {
      throw new Error(`upstream refused Bearer ${TOKEN}`);
    };
    const client = new DataLakeAnalyticsClient({ fetch: leaking, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(TOKEN);
    expect(String((error as Error).message)).toContain("[REDACTED]");

    const server = createMcpServer(client);
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(TOKEN);
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent requests keep per-client credentials isolated", async () => {
    const { fetch, calls } = mockFetch(async () => {
      await Promise.resolve();
      return json({ value: [] });
    });
    const first = new DataLakeAnalyticsClient({ fetch, token: "token-one" });
    const second = new DataLakeAnalyticsClient({ fetch, token: "token-two" });
    await Promise.all([
      ...Array.from({ length: 10 }, () => first.listOperations()),
      ...Array.from({ length: 10 }, () => second.listOperations()),
    ]);
    expect(calls).toHaveLength(20);
    const seen = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(seen).toEqual(new Set(["Bearer token-one", "Bearer token-two"]));
    expect(calls.every((call) => call.url.startsWith("https://management.azure.com/"))).toBe(true);
  });
});
