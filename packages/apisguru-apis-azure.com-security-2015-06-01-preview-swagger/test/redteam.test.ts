import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SecurityCenterClient,
  createClient,
  sanitizeJsonValue,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "centralus";

describe("red team: SSRF and origin override", () => {
  test("never lets a hostile base URL or path retarget the request origin", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    // A protocol-relative path is normalised against the configured base, so the
    // origin is preserved and the hostile host becomes a path segment.
    expect(new URL(client.buildUrl("//attacker.test/providers").toString()).origin).toBe(
      "https://management.azure.com"
    );
    expect(new URL(client.buildUrl("/providers").toString()).origin).toBe("https://management.azure.com");

    const smuggled = createClient({ baseUrl: "https://management.azure.com@attacker.test" });
    expect(() => smuggled.buildUrl("/providers")).toThrow(/credentials/);

    const withCredentials = createClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => withCredentials.buildUrl("/providers")).toThrow("must not contain credentials");

    const fileProtocol = createClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileProtocol.buildUrl("/providers")).toThrow("Unsupported protocol");

    const ftpProtocol = createClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpProtocol.buildUrl("/providers")).toThrow("Unsupported protocol");
  });
});

describe("red team: path traversal", () => {
  test("refuses dot segments, encoded slashes and backslashes in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LOCATION }));
    const client = createClient({ fetch });

    for (const hostile of ["..", ".", "%2e%2e", "..%2f..%2fadmin", "a/../../b", "a\\..\\b", "%2E%2E%2F"]) {
      await expect(client.locationsGet(SUBSCRIPTION, hostile)).rejects.toThrow(/rejected/i);
    }
    expect(calls).toHaveLength(0);

    await expect(client.locationsGet(SUBSCRIPTION, "central\u0000us")).rejects.toThrow("Control character");
    await expect(client.locationsGet(SUBSCRIPTION, "x".repeat(600))).rejects.toThrow("too long");

    await client.locationsGet(SUBSCRIPTION, "central us");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/locations/central%20us")).toBe(true);
  });
});

describe("red team: prototype pollution", () => {
  test("response JSON never carries __proto__ or constructor keys", async () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"value":[]}');
    const { fetch } = mockFetch(() => json(hostile));
    const client = createClient({ fetch });
    const result = (await client.alertsList(SUBSCRIPTION)) as unknown as Record<string, unknown>;

    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(result.value).toEqual([]);
  });

  test("sanitizeJsonValue drops nested prototype keys", () => {
    const cleaned = sanitizeJsonValue(JSON.parse('{"a":{"__proto__":{"polluted":true}}}')) as Record<
      string,
      Record<string, unknown>
    >;
    expect(Object.keys(cleaned.a ?? {})).toEqual([]);
  });

  test("query parameter names refuse prototype keys", () => {
    const client = createClient({});
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(Object.keys(hostileQuery)).toContain("__proto__");
    expect(() => client.buildUrl("/providers", hostileQuery)).toThrow(/Unsafe query parameter name/);
  });

  test("MCP tool input refuses prototype keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "locations_get");
    if (!tool) {
      throw new Error("locations_get tool missing");
    }
    const hostileInput = JSON.parse(`{"subscriptionId":"${SUBSCRIPTION}","__proto__":{"polluted":true}}`);
    expect(tool.inputSchema.safeParse(hostileInput).success).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF and control characters in auth and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));

    const injectedToken = createClient({ fetch, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(injectedToken.operationsList()).rejects.toThrow("Invalid CRLF sequence");

    const injectedHeader = createClient({ fetch, headers: { "X-Tenant": "a\nb" }, maxRetries: 0 });
    await expect(injectedHeader.operationsList()).rejects.toThrow("Invalid CRLF sequence");

    const badName = createClient({ fetch, headers: { "X-Bad: Name": "v" }, maxRetries: 0 });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");

    // Nothing hostile ever reached fetch.
    expect(calls).toHaveLength(0);

    const clean = createClient({ fetch, token: "good-token" });
    await clean.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer good-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("red team: ReDoS and payload denial of service", () => {
  test("MCP schemas reject oversized hostile strings without backtracking", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "locations_get");
    if (!tool) {
      throw new Error("locations_get tool missing");
    }
    const hostile = `${"a".repeat(200_000)}${"!".repeat(50)}`;
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ subscriptionId: hostile, ascLocation: LOCATION });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);

    const traversalBomb = "a/".repeat(1_000);
    expect(tool.inputSchema.safeParse({ subscriptionId: traversalBomb, ascLocation: LOCATION }).success).toBe(false);
  });

  test("refuses oversized and deeply nested response bodies", async () => {
    const deep = `${"[".repeat(64)}1${"]".repeat(64)}`;
    const deepClient = new SecurityCenterClient({ fetch: mockFetch(() => new Response(deep)).fetch });
    await expect(deepClient.operationsList()).rejects.toThrow("nesting exceeds");

    const big = JSON.stringify({ value: "x".repeat(4_000) });
    const bigClient = new SecurityCenterClient({
      fetch: mockFetch(() => new Response(big)).fetch,
      maxResponseBytes: 128,
    });
    await expect(bigClient.operationsList()).rejects.toThrow("exceeds 128 code units");
  });
});

describe("red team: token leakage and OAuth refresh race", () => {
  test("never echoes the bearer token in errors or tool results", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() =>
      json({ error: { message: `rejected token ${token} for caller` } }, 400)
    );
    const client = new SecurityCenterClient({ fetch, token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(token)).toBe(false);
      expect(JSON.stringify(error.body).includes(token)).toBe(false);
      expect(JSON.stringify(error.body).includes("[redacted]")).toBe(true);
    }

    const server = createMcpServer(new SecurityCenterClient({ fetch, token, maxRetries: 0 }));
    const result = await server.callTool("locations_get", { subscriptionId: SUBSCRIPTION, ascLocation: LOCATION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(token)).toBe(false);
  });

  test("serialises concurrent OAuth refreshes into a single flight", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call <= 5) {
        return json({ message: "expired" }, 401);
      }
      return json({ value: [] });
    });
    const client = new SecurityCenterClient({
      fetch,
      token: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return "fresh-token";
      },
    });

    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
    const retried = calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh-token");
    expect(retried.length).toBe(5);
    expect(calls.every((call) => !call.headers.get("Authorization")?.includes("\r\n"))).toBe(true);
  });
});
