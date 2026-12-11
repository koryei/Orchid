import { describe, expect, test } from "bun:test";
import { OAuthTokenProvider } from "../src/auth";
import {
  ApiError,
  OrchidClient,
  redact,
  sanitizeJson,
  type ClientOptions,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const PARENT = "projects/p1/locations/us-central1";
const ORIGIN = "https://gkebackup.googleapis.com";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(status = 200): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({}), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

function clientFor(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ maxRetries: 0, ...overrides });
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let index = 0; index < depth; index += 1) {
    node = { child: node };
  }
  return node;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("SSRF / origin override", () => {
  test("protocol-relative and absolute paths are refused", () => {
    const client = clientFor();
    expect(() => client.buildUrl("//evil.example.test/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("https://evil.example.test/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/v1/..\\..\\evil")).toThrow("Invalid endpoint path");
  });

  test("an absolute URL smuggled through a path parameter is refused", async () => {
    const { fetch, calls } = mockFetch();
    await expect(clientFor({ fetch }).getVolumeRestore("https://evil.example.test/v1/steal")).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("a scheme-carrying name cannot change the request origin", async () => {
    const { fetch, calls } = mockFetch();
    await clientFor({ fetch }).getVolumeRestore("evil.example.test:8080/v1/steal");
    expect(calls[0]?.url.origin).toBe(ORIGIN);
    expect(calls[0]?.url.pathname).toBe("/v1/evil.example.test%3A8080/v1/steal");
  });

  test("a host-override base URL is rejected before any request", async () => {
    const { fetch, calls } = mockFetch();
    const client = clientFor({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(client.listLocations(PARENT)).rejects.toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });
});

describe("path traversal", () => {
  const payloads = ["projects/../../etc/passwd", "projects/%2e%2e/secret", "projects/a%2fb", "projects\\..\\..\\win"];

  for (const payload of payloads) {
    test(`refuses traversal payload ${payload}`, async () => {
      const { fetch, calls } = mockFetch();
      await expect(clientFor({ fetch }).listBackupPlans(payload)).rejects.toThrow("Invalid path parameter");
      expect(calls).toHaveLength(0);
    });
  }

  test("a dot segment is refused even without a slash pair", async () => {
    const { fetch } = mockFetch();
    await expect(clientFor({ fetch }).getVolumeRestore("projects/p1/../p2")).rejects.toThrow("Invalid path parameter");
  });

  test("a CRLF-bearing path parameter is refused", async () => {
    const { fetch, calls } = mockFetch();
    await expect(clientFor({ fetch }).getVolumeRestore("projects/p1\r\nHost: evil")).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("prototype pollution", () => {
  test("a __proto__ query key never reaches Object.prototype", async () => {
    const { fetch } = mockFetch();
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, string>;
    await clientFor({ fetch }).listBackupPlans(PARENT, hostile);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(probe, "polluted")).toBe(false);
  });

  test("a __proto__ request body key is refused before any request", async () => {
    const { fetch, calls } = mockFetch();
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, unknown>;
    await expect(clientFor({ fetch }).createBackup(PARENT, hostile)).rejects.toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
  });

  test("constructor.prototype payloads are refused too", async () => {
    const { fetch } = mockFetch();
    const hostile = JSON.parse('{"constructor":{"prototype":{"polluted":"yes"}}}') as Record<string, unknown>;
    await expect(clientFor({ fetch }).createBackup(PARENT, hostile)).rejects.toThrow("Prototype pollution key rejected");
  });

  test("sanitized JSON has a null prototype", () => {
    const clean = sanitizeJson(JSON.parse('{"safe":1}')) as Record<string, unknown>;
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(clean.safe).toBe(1);
  });
});

describe("CRLF / header injection", () => {
  test("a header value with CRLF is refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = clientFor({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listLocations(PARENT)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("a header name with CRLF is refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = clientFor({ fetch, headers: { "X-Bad\r\nInjected": "1" } });
    await expect(client.listLocations(PARENT)).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("callers cannot override Authorization or Host", async () => {
    const { fetch } = mockFetch();
    await expect(clientFor({ fetch, headers: { Authorization: "Bearer attacker" } }).listLocations(PARENT)).rejects.toThrow(
      "Header not allowed: authorization"
    );
    await expect(clientFor({ fetch, headers: { Host: "evil.example.test" } }).listLocations(PARENT)).rejects.toThrow(
      "Header not allowed: host"
    );
  });

  test("a CRLF-bearing access token is refused", async () => {
    const { fetch, calls } = mockFetch();
    await expect(clientFor({ fetch, accessToken: "token\r\nX-Injected: 1" }).listLocations(PARENT)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("a CRLF-bearing query value is refused", async () => {
    const { fetch, calls } = mockFetch();
    await expect(clientFor({ fetch }).listBackupPlans(PARENT, { filter: "a\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid query parameter value"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS / oversized and deep payloads", () => {
  test("an oversized query value is refused", async () => {
    const { fetch } = mockFetch();
    await expect(clientFor({ fetch }).listBackupPlans(PARENT, { filter: "a".repeat(9000) })).rejects.toThrow(
      "Invalid query parameter value"
    );
  });

  test("deeply nested bodies are refused instead of exhausting the stack", async () => {
    const { fetch, calls } = mockFetch();
    await expect(clientFor({ fetch }).createBackup(PARENT, nested(200))).rejects.toThrow("nesting too deep");
    expect(calls).toHaveLength(0);
  });

  test("a huge body is refused by the node budget", async () => {
    const { fetch } = mockFetch();
    const huge = Array.from({ length: 25_000 }, (_value, index) => index);
    await expect(clientFor({ fetch }).createBackup(PARENT, { items: huge })).rejects.toThrow("Payload too large");
  });

  test("MCP schemas reject oversized, traversal-bearing and CRLF path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "list_backups");
    if (!tool) {
      throw new Error("list_backups tool missing");
    }
    expect(tool.inputSchema.safeParse({ parent: "p".repeat(4096) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "projects/../../etc/passwd" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "projects/p1\r\nInjected: 1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: PARENT, pageSize: 10_000_000 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: PARENT, pageSize: 10 }).success).toBe(true);
  });

  test("a deeply nested MCP body is refused by the handler", async () => {
    const server = createMcpServer(clientFor({ fetch: mockFetch().fetch }));
    const result = await server.callTool("create_backup", { parent: PARENT, backup: nested(200) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });
});

describe("token leakage and refresh races", () => {
  test("redact strips bearer and ya29 style credentials", () => {
    const text = redact("Authorization: Bearer ya29.secret-value access_token=abc123");
    expect(text).not.toContain("ya29.secret-value");
    expect(text).not.toContain("abc123");
  });

  test("a raw error body carrying a bearer token is redacted", async () => {
    const fetchImpl: FetchLike = async () => new Response("upstream: Authorization: Bearer leak-me-123", { status: 500 });
    const error = await clientFor({ fetch: fetchImpl }).listLocations(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(String(error.body)).not.toContain("leak-me-123");
      expect(error.message).not.toContain("leak-me-123");
    }
  });

  test("a failing refresh never leaks the token into the error", async () => {
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        throw new Error("boom for Bearer ya29.secret-token");
      },
    });
    const error = await provider.getToken().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("ya29.secret-token");
    }
  });

  test("an empty refreshed token is refused", async () => {
    const provider = new OAuthTokenProvider({ refresh: async () => "" });
    await expect(provider.getToken()).rejects.toThrow("empty token");
  });

  test("a concurrent refresh burst mints exactly one token", async () => {
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await wait(10);
        return `tok-${refreshes}`;
      },
    });
    const tokens = await Promise.all([provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(new Set(tokens).size).toBe(1);
    expect(refreshes).toBe(1);
  });

  test("invalidate during an in-flight refresh cannot mint a second token", async () => {
    let refreshes = 0;
    const provider = new OAuthTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await wait(10);
        return `tok-${refreshes}`;
      },
    });
    const first = provider.getToken();
    provider.invalidate();
    const second = provider.getToken();
    expect(await first).toBe(await second);
    expect(refreshes).toBe(1);
  });
});
