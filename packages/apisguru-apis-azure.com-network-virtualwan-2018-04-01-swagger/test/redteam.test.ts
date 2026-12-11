import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  buildPath,
  type ClientOptions,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { isSafePayload, redactSecrets, sanitizeHeaderValue, sanitizeJson, sanitizePathSegment } from "../src/security";
import { deeplyNested, oversized, parseHostile } from "./support";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUB = "sub-1";
const RG = "rg1";

const SECRET = "super-secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("rejects non-HTTP base URLs and base URLs carrying credentials", () => {
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const credentialClient = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => credentialClient.buildUrl("/subscriptions")).toThrow("must not contain credentials");
  });

  test("absolute and protocol-relative paths cannot change the request origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["https://evil.test/steal", "//evil.test/steal", "\\\\evil.test/steal", "/\\evil.test"]) {
      const url = client.buildUrl(hostile);
      expect(url.hostname).toBe("management.azure.com");
      expect(url.origin).toBe("https://management.azure.com");
    }
  });

  test("a host name smuggled through a path parameter stays inside the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.virtualHubsList({ subscriptionId: "evil.test:8080@attacker.test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).toContain("evil.test%3A8080%40attacker.test");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments and control characters in path parameters", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: ".." })).toThrow(
      "Invalid path parameter"
    );
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: "." })).toThrow(
      "Invalid path parameter"
    );
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: "a\r\nb" })).toThrow(
      "Invalid characters in path parameter"
    );
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: "x".repeat(1025) })).toThrow(
      "Path parameter too long"
    );
  });

  test("encoded traversal sequences stay inside one path segment", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const cases = ["../admin", "..%2f..%2fadmin", "%2e%2e/%2e%2e/admin", "a/../../b", "..\\..\\windows"];
    for (const hostile of cases) {
      const segment = sanitizePathSegment("subscriptionId", hostile);
      expect(segment).not.toContain("/");
      expect(segment).not.toContain("\\");
      const url = client.buildUrl(buildPath("/subscriptions/{subscriptionId}/providers", { subscriptionId: hostile }));
      expect(url.pathname.split("/")).toHaveLength(4);
      expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
      expect(url.pathname.endsWith("/providers")).toBe(true);
    }
  });

  test("a traversal attempt is refused before any request is sent", () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch });
    expect(() => client.virtualHubsGet({ subscriptionId: SUB, resourceGroupName: "..", virtualHubName: "hub1" })).toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("forged __proto__ and constructor.prototype keys are dropped", () => {
    const hostile = parseHostile(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"name":"hub"}'
    );
    const cleaned = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(cleaned)).toEqual(["name"]);
    expect(cleaned.name).toBe("hub");
    expect(Object.getPrototypeOf(cleaned)).toBe(Object.prototype);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("a poisoned request body reaches fetch without the pollution keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body = parseHostile('{"__proto__":{"polluted":"yes"},"tags":{"env":"prod"}}') as Record<string, unknown>;
    await client.virtualHubsUpdateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "hub1",
      body,
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.keys(sent)).toEqual(["tags"]);
    expect(String(calls[0]?.body)).not.toContain("__proto__");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values, header names and bearer tokens cannot split a request", async () => {
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("x".repeat(9000))).toThrow("Header value too long");

    const cases: ClientOptions[] = [
      { headers: { "X-Trace": "a\r\nInjected: 1" } },
      { headers: { "X-Trace\r\nInjected": "1" } },
      { accessToken: `${SECRET}\r\nX-Evil: 1` },
    ];
    for (const options of cases) {
      const { fetch, calls } = mockFetch(() => json({ value: [] }));
      const client = new OrchidClient({ fetch, maxRetries: 0, ...options });
      await expect(client.vpnSitesList({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
      expect(calls).toHaveLength(0);
    }
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("hostile identifiers are rejected by the MCP schema in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_hubs_get");
    if (!tool) {
      throw new Error("virtual_hubs_get tool missing");
    }
    const started = Date.now();
    const hostile = `${"a1-".repeat(2000)}!`;
    const result = tool.inputSchema.safeParse({ subscriptionId: hostile, resourceGroupName: RG, virtualHubName: "h" });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, virtualHubName: "h" }).success).toBe(
      true
    );
  });

  test("deeply nested and oversized payloads are refused", () => {
    expect(isSafePayload(deeplyNested(8))).toBe(true);
    expect(isSafePayload(deeplyNested(64))).toBe(false);
    expect(isSafePayload(oversized(6000, 64))).toBe(false);
    expect(() => sanitizeJson(deeplyNested(64))).toThrow("Payload nesting is too deep");
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_hubs_create_or_update");
    if (!tool) {
      throw new Error("virtual_hubs_create_or_update tool missing");
    }
    const nested = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "hub1",
      body: deeplyNested(64) as Record<string, unknown>,
    });
    expect(nested.success).toBe(false);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("the bearer token never appears in transport or API error messages", async () => {
    const apiClient = new OrchidClient({
      accessToken: SECRET,
      maxRetries: 0,
      fetch: mockFetch(() => json({ message: `denied for ${SECRET}` }, 401)).fetch,
    });
    const apiError = await apiClient.virtualHubsList({ subscriptionId: SUB }).catch((error: unknown) => error);
    expect(apiError instanceof ApiError).toBe(true);
    if (apiError instanceof ApiError) {
      expect(apiError.message).not.toContain(SECRET);
    }

    const networkClient = new OrchidClient({
      accessToken: SECRET,
      maxRetries: 0,
      fetch: async () => {
        throw new Error(`socket closed while sending ${SECRET}`);
      },
    });
    const networkError = await networkClient.virtualHubsList({ subscriptionId: SUB }).catch((error: unknown) => error);
    expect(networkError instanceof Error).toBe(true);
    if (networkError instanceof Error) {
      expect(networkError.message).not.toContain(SECRET);
      expect(networkError.message).toContain("[REDACTED]");
    }

    const server = createMcpServer(networkClient);
    const result = await server.callTool("vpn_sites_list", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);

    expect(redactSecrets(`leaked ${SECRET} here`, [SECRET, undefined])).toBe("leaked [REDACTED] here");
  });

  test("concurrent refreshes collapse into a single OAuth call", async () => {
    const client = new OrchidClient({ accessToken: "old-token" });
    let oauthCalls = 0;
    client.setRefreshHandler(async () => {
      oauthCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-token-${oauthCalls}`;
    });
    const results = await Promise.all([
      client.refreshAccessToken(),
      client.refreshAccessToken(),
      client.refreshAccessToken(),
      client.refreshAccessToken(),
    ]);
    expect(oauthCalls).toBe(1);
    expect(client.refreshes).toBe(1);
    expect(results).toEqual(["fresh-token-1", "fresh-token-1", "fresh-token-1", "fresh-token-1"]);
    expect(client.token).toBe("fresh-token-1");

    await client.refreshAccessToken();
    expect(oauthCalls).toBe(2);
    expect(client.token).toBe("fresh-token-2");
  });

  test("refresh without a handler fails closed instead of sending a stale token", async () => {
    const client = new OrchidClient({ accessToken: "old-token" });
    await expect(client.refreshAccessToken()).rejects.toThrow("No refresh handler configured");
    expect(client.refreshes).toBe(0);
    expect(client.token).toBe("old-token");
  });
});
