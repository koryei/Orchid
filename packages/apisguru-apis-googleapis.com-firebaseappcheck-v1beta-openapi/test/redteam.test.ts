import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MAX_VALUE_LENGTH,
  OrchidClient,
  assertSafeJson,
  redactSecrets,
  serializeBody,
  type DebugToken,
  type FetchLike,
  type VerifyAppCheckTokenRequest,
} from "../src/client";
import {
  MAX_ERROR_TEXT,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  exceedsInputBounds,
  isUnsafeName,
} from "../src/mcp";

const BASE = "https://firebaseappcheck.googleapis.com";
const PARENT = "projects/123";

function mockFetch(handler: (url: URL) => Response): { fetch: FetchLike; calls: URL[] } {
  const calls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push(url);
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red-team: SSRF and origin override", () => {
  test("never lets a path or base URL escape the configured origin", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(client.buildUrl("https://evil.test/v1beta/projects").origin).toBe(BASE);
    expect(() => client.buildUrl("//evil.test/v1beta/projects")).toThrow("Protocol-relative");
    expect(() => client.buildUrl("/\\evil.test/v1beta/projects")).toThrow();
    expect(client.buildUrl("/v1beta/projects/123/services").origin).toBe(BASE);
    expect(() => new OrchidClient({ baseUrl: "file:///etc" }).buildUrl("/passwd")).toThrow(
      "Unsupported protocol"
    );
  });

  test("keeps the configured origin when a query value embeds another host", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl("/v1beta/projects/123/services", {
      fields: "https://evil.test/@attacker",
    });
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("fields")).toBe("https://evil.test/@attacker");
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot segments, encoded dot segments, backslashes and NUL bytes", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getResourcePolicy("projects/123/../../secrets")).rejects.toThrow("path traversal");
    await expect(client.getResourcePolicy("projects/%2e%2e/admin")).rejects.toThrow("path traversal");
    await expect(client.getResourcePolicy("projects\\..\\secrets")).rejects.toThrow("path traversal");
    await expect(client.getResourcePolicy("projects/123\u0000/services")).rejects.toThrow(
      "Invalid control character"
    );
    expect(calls).toHaveLength(0);
  });

  test("accepts legitimate relative names unchanged", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.getResourcePolicy("projects/123/services/oauth2.googleapis.com/resourcePolicies/p");
    expect(calls[0]?.pathname).toBe("/v1beta/projects/123/services/oauth2.googleapis.com/resourcePolicies/p");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in bodies and queries", () => {
    expect(() => serializeBody(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(
      "Prototype pollution"
    );
    expect(() => serializeBody({ constructor: { prototype: { polluted: true } } })).toThrow(
      "Prototype pollution"
    );
    expect(() => assertSafeJson({ safe: { prototype: 1 } })).toThrow("Prototype pollution");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const poisoned = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/v1beta/projects/123/services", poisoned)).toThrow(
      "Prototype pollution"
    );
  });

  test("rejects oversized, deep and cyclic JSON payloads before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 80; i += 1) {
      deep = { child: deep };
    }
    await expect(
      client.verifyAppCheckToken(PARENT, { appCheckToken: "x", ...deep } as VerifyAppCheckTokenRequest)
    ).rejects.toThrow("maximum depth");
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic["self"] = cyclic;
    await expect(client.createDebugToken(PARENT, cyclic as unknown as DebugToken)).rejects.toThrow(
      "cyclic reference"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("blocks CRLF in custom header values, bearer tokens and header names", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } }).listServices(PARENT)
    ).rejects.toThrow("Invalid CRLF");
    await expect(
      new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" }).listServices(PARENT)
    ).rejects.toThrow("Invalid CRLF");
    await expect(
      new OrchidClient({ fetch, headers: { "X Bad\r\nName": "value" } }).listServices(PARENT)
    ).rejects.toThrow("Invalid header name");
  });

  test("blocks control characters and oversized query values", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1beta/projects/123/services", { filter: "a\r\nb" })).toThrow(
      "Invalid control character"
    );
    expect(() =>
      client.buildUrl("/v1beta/projects/123/services", { filter: "x".repeat(MAX_VALUE_LENGTH + 1) })
    ).toThrow("maximum length");
  });
});

describe("red-team: ReDoS and payload DoS in MCP schemas", () => {
  test("bounds untrusted inputs iteratively before schema recursion", () => {
    let deep: Record<string, unknown> = {};
    for (let i = 0; i < 5_000; i += 1) {
      deep = { next: deep };
    }
    expect(exceedsInputBounds(deep)).toBe(true);
    expect(exceedsInputBounds({ parent: PARENT })).toBe(false);
    expect(exceedsInputBounds({ items: new Array(50_000).fill("x") })).toBe(true);
  });

  test("rejects pathological strings, unsafe names and polluted bodies in strict schemas", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tooLong = await server.callTool("projects_services_resource_policies_get", {
      name: "a".repeat(200_000),
    });
    expect(tooLong.isError).toBe(true);
    const traversal = await server.callTool("projects_services_resource_policies_get", {
      name: "projects/123/%2e%2e/secrets",
    });
    expect(traversal.isError).toBe(true);
    const polluted = await server.callTool("projects_apps_exchange_debug_token", {
      app: "projects/123/apps/a",
      body: { debugToken: "x", constructor: { prototype: { polluted: true } } },
    });
    expect(polluted.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(isUnsafeName("projects/123/services")).toBe(false);
    expect(isUnsafeName("projects/123/../secrets")).toBe(true);
    expect(MCP_TOOLS).toHaveLength(30);
  });
});

describe("red-team: token leakage and OAuth refresh race", () => {
  test("redacts bearer tokens and API keys from error text", async () => {
    expect(redactSecrets("Bearer supersecret failed")).toBe("Bearer [redacted] failed");
    expect(redactSecrets("GET /x?key=abc123&alt=json")).toBe("GET /x?key=[redacted]&alt=json");
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, accessToken: "supersecret", apiKey: "abc123", maxRetries: 0 });
    const error = await client.listServices(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const text = error instanceof Error ? error.message : String(error);
    expect(text).not.toContain("supersecret");
    expect(text).not.toContain("abc123");
  });

  test("coalesces concurrent token refreshes into a single in-flight request", async () => {
    let refreshes = 0;
    const client = new OrchidClient({
      fetch: mockFetch(() => json({ services: [] })).fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.listServices(PARENT),
      client.listServices(PARENT),
      client.listServices(PARENT),
      client.listServices(PARENT),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
    await client.listServices(PARENT);
    expect(refreshes).toBe(2);
  });

  test("truncates and redacts error results returned to MCP callers", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const tools = createMcpTools(new OrchidClient({ fetch, accessToken: "supersecret", maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "projects_services_list");
    if (!tool) {
      throw new Error("projects_services_list tool missing");
    }
    const result = await tool.handler({ parent: PARENT });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("supersecret");
    expect(text.startsWith("403:")).toBe(true);
    expect(text.length).toBeLessThanOrEqual(MAX_ERROR_TEXT + 64);
  });
});
