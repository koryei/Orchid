/**
 * Hostile red-team regression suite.
 *
 * Each block injects a real exploit vector and asserts the SDK/MCP layer
 * refuses it: SSRF origin override, path traversal, prototype pollution,
 * CRLF/header injection, ReDoS/oversized/deep payloads, and auth token
 * leakage plus concurrent OAuth refresh races.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import {
  MAX_PAYLOAD_DEPTH,
  assertPayloadDepth,
  assertSafeBaseUrl,
  assertSafeKey,
  assertSameOrigin,
  isSafeKey,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizePathParam,
  sanitizeQueryKey,
} from "../src/guard";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { HUB, HUBS, HUB_NAME, HUB_PATH, RG, SITE_PATH, SUB_HUBS_PATH, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUB_PARAMS = { subscriptionId: SUB_ID };
const HUB_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RG, virtualHubName: HUB_NAME };

describe("redteam: SSRF and origin override", () => {
  test("rejects cross-origin base URLs, embedded credentials and non-http schemes", () => {
    const base = new URL("https://management.azure.com");
    expect(() => assertSameOrigin(new URL("https://attacker.test/x"), base)).toThrow("SSRF blocked");
    expect(() => assertSameOrigin(new URL("http://management.azure.com/x"), base)).toThrow("SSRF blocked");
    expect(() => assertSafeBaseUrl(new URL("https://user:pass@management.azure.com"))).toThrow(
      "must not embed credentials"
    );
    expect(() => assertSafeBaseUrl(new URL("https://management.azure.com/?redirect=http://evil.test"))).toThrow(
      "must not contain a query string or fragment"
    );
    expect(() => assertSafeBaseUrl(new URL("file:///etc/passwd"))).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl(new URL("gopher://management.azure.com"))).toThrow("Unsupported protocol");
  });

  test("path parameters cannot rewrite the request origin or host", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["//evil.test/x", "@evil.test", "https://evil.test", "..%2f..%2fevil"]) {
      expect(() =>
        client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs", {
          subscriptionId: hostile,
        })
      ).toThrow("Unsafe path parameter");
    }
    const url = client.buildUrl(SUB_HUBS_PATH, { subscriptionId: SUB_ID });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("query parameters cannot smuggle a second origin", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(SUB_HUBS_PATH, { subscriptionId: SUB_ID }, { "api-version": "2018-06-01" });
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(() => client.buildUrl(SUB_HUBS_PATH, { subscriptionId: SUB_ID }, { "x\r\ny": "1" })).toThrow(
      "Invalid query parameter name"
    );
    expect(() => sanitizeQueryKey("__proto__")).toThrow("Unsafe object key");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded, double-encoded and backslash traversal", () => {
    for (const hostile of ["../etc", "..", ".", "%2e%2e%2fetc", "%2E%2E", "a/b", "a\\b", "%00", "%252e%252e", ""]) {
      expect(() => sanitizePathParam(hostile)).toThrow("Unsafe path parameter");
    }
    expect(sanitizePathParam("virtualHub1")).toBe("virtualHub1");
    expect(sanitizePathParam("rg.with(parens)")).toBe("rg.with(parens)");
  });

  test("traversal in a route parameter never escapes the resource path", async () => {
    const { fetch, calls } = recordingFetch(() => json(HUB));
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualHubsGet({ subscriptionId: SUB_ID, resourceGroupName: "..%2f..", virtualHubName: HUB_NAME })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject traversal-shaped resource names before dispatch", async () => {
    const { fetch, calls } = recordingFetch(() => json(HUB));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const hostile of ["../../admin", "a/b", "a%2fb", "..%2e"]) {
      const result = await server.callTool("virtual_hubs_get", {
        ...HUB_PARAMS,
        virtualHubName: hostile,
      });
      expect(result.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys", () => {
    expect(isSafeKey("__proto__")).toBe(false);
    expect(isSafeKey("constructor")).toBe(false);
    expect(isSafeKey("prototype")).toBe(false);
    expect(isSafeKey("tags")).toBe(true);
    expect(() => assertSafeKey("__proto__")).toThrow("Unsafe object key");

    const polluted = JSON.parse('{"__proto__":{"polluted":true},"tags":{"a":"b"}}');
    expect(() => sanitizeJsonValue(polluted)).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("nested pollution and hostile prototypes are refused by the client", async () => {
    const { fetch, calls } = recordingFetch(() => json(HUB));
    const client = new OrchidClient({ fetch });
    const nested = JSON.parse('{"tags":{"ok":"1"},"properties":{"constructor":{"prototype":{"x":1}}}}');
    await expect(client.virtualHubsUpdateTags(HUB_PARAMS, nested)).rejects.toThrow("Unsafe object key");

    const classed = new (class Payload {
      readonly tags = { a: "b" };
    })();
    await expect(client.virtualHubsUpdateTags(HUB_PARAMS, classed)).rejects.toThrow("Unsafe object prototype");
    expect(calls).toHaveLength(0);
  });

  test("MCP tag schemas reject pollution keys", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch(() => json(HUB)).fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_hubs_update_tags");
    if (!tool) {
      throw new Error("virtual_hubs_update_tags tool missing");
    }
    const hostile = JSON.parse('{"tags":{"__proto__":"x"}}');
    const result = await tool.handler({ ...HUB_PARAMS, body: hostile });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values reject control characters", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid control character");
    expect(() => sanitizeHeaderName("X-Bad\r\nHost")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Bad")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Good")).toBe("X-Good");
  });

  test("injected Authorization and custom headers never reach fetch", async () => {
    const { fetch, calls } = recordingFetch(() => json(HUBS));
    const custom = new OrchidClient({ fetch, headers: { "X-Evil": "ok\r\nHost: attacker.test" } });
    await expect(custom.virtualHubsList(SUB_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const badName = new OrchidClient({ fetch, headers: { "X-Evil\r\nHost": "ok" } });
    await expect(badName.virtualHubsList(SUB_PARAMS)).rejects.toThrow("Invalid header name");
    const token = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(token.virtualHubsList(SUB_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("depth guard is iterative and rejects hostile nesting without overflowing", () => {
    let deep: Record<string, unknown> = {};
    const root = deep;
    for (let i = 0; i < 5_000; i += 1) {
      const next: Record<string, unknown> = {};
      deep.inner = next;
      deep = next;
    }
    expect(() => assertPayloadDepth(root)).toThrow("maximum nesting depth");
    expect(() => sanitizeJsonValue(root)).toThrow("maximum nesting depth");
    expect(assertPayloadDepth({ a: { b: { c: 1 } } })).toEqual({ a: { b: { c: 1 } } });
    expect(MAX_PAYLOAD_DEPTH).toBeGreaterThan(0);
  });

  test("oversized payloads are refused before serialization", async () => {
    const { fetch, calls } = recordingFetch(() => json(HUB));
    const client = new OrchidClient({ fetch });
    const huge = { tags: { big: "x".repeat(2_000_000) } };
    await expect(client.virtualHubsUpdateTags(HUB_PARAMS, huge)).rejects.toThrow("Payload exceeds maximum size");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas bound input length so a hostile regex input stays linear", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => json(HUB)).fetch }));
    const started = Date.now();
    const hostile = `${"a".repeat(50_000)}!`;
    const result = await server.callTool("vpn_sites_get", {
      subscriptionId: hostile,
      resourceGroupName: hostile,
      vpnSiteName: hostile,
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
    const deepResult = await server.callTool("vpn_sites_get", JSON.parse("[" + "[".repeat(200) + "]" + "]".repeat(200)));
    expect(deepResult.isError).toBe(true);
  });

  test("oversized tag records are rejected by the MCP schema", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch(() => json(HUB)).fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_hubs_update_tags");
    if (!tool) {
      throw new Error("virtual_hubs_update_tags tool missing");
    }
    const tags: Record<string, string> = {};
    for (let i = 0; i < 200; i += 1) {
      tags[`k${i}`] = "v";
    }
    const result = await tool.handler({ ...HUB_PARAMS, body: { tags } });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages and bodies are redacted", async () => {
    const { fetch } = recordingFetch(() =>
      json({ code: "Unauthorized", message: "Bearer super-secret-token rejected", sharedKey: "s3cr3t" }, 401)
    );
    const client = new OrchidClient({ fetch, accessToken: "super-secret-token" });
    const error = await client.virtualHubsList(SUB_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("super-secret-token");
      expect(String(error.body)).not.toContain("s3cr3t");
    }
    expect(redactSecrets('{"sharedKey":"abc"}')).toBe('{"sharedKey":"[REDACTED]"}');
    expect(redactSecrets("authorization: bearer abc.def")).toBe("authorization: bearer [REDACTED]");
  });

  test("concurrent requests share exactly one OAuth refresh", async () => {
    const { fetch, calls } = recordingFetch(() => json(HUBS));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.virtualHubsList(SUB_PARAMS),
      client.virtualHubsList(SUB_PARAMS),
      client.virtualHubsList(SUB_PARAMS),
      client.virtualHubsList(SUB_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(new Set(calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
  });

  test("a failing refresh does not poison later requests", async () => {
    const { fetch } = recordingFetch(() => json(HUBS));
    let attempts = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
      maxRetries: 0,
    });
    await expect(client.virtualHubsList(SUB_PARAMS)).rejects.toThrow("refresh failed");
    await expect(client.virtualHubsList(SUB_PARAMS)).resolves.toEqual(HUBS);
    expect(attempts).toBe(2);
  });

  test("the token never appears in the request path or query", async () => {
    const { fetch, calls } = recordingFetch(() => json(HUB));
    const client = new OrchidClient({ fetch, accessToken: "path-secret" });
    await client.virtualHubsGet({ ...HUB_PARAMS, virtualHubName: HUB_NAME });
    expect(calls[0]?.url.pathname).toBe(HUB_PATH);
    expect(calls[0]?.url.toString()).not.toContain("path-secret");
    expect(calls[0]?.url.search).not.toContain("path-secret");
    expect(SITE_PATH.startsWith("/subscriptions")).toBe(true);
  });
});
