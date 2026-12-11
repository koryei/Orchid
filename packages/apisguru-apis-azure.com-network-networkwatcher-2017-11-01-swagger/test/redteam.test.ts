import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  SDK_ENDPOINTS,
  API_PATHS,
  fillPath,
  type FetchLike,
  type TagsObject,
} from "../src/client";
import {
  auditToolInput,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePathSegment,
  createSecureClient,
  createSecureMcpTools,
  createTokenCache,
  redact,
  sanitizeJson,
} from "../src/index";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const WATCHER_PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" };

/** Untrusted path parameters: a plain string map, exactly what an attacker controls. */
const watcherPath = (name: string): Record<string, string> => ({ ...WATCHER_PARAMS, networkWatcherName: name });

describe("redteam: SSRF and origin override", () => {
  test("rejects credential-embedded, non-http and query-carrying base URLs", () => {
    expect(() => assertSafeBaseUrl("https://user:pass@management.azure.com")).toThrow("credentials");
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("gopher://management.azure.com")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("https://management.azure.com/?next=http://evil.test")).toThrow(
      "query string"
    );
    expect(() => assertSafeBaseUrl("https://management.azure.com/#@evil.test")).toThrow("fragment");
    expect(() => assertSafeBaseUrl("https://management.azure.com\\@evil.test")).toThrow("Invalid base URL");
    expect(assertSafeBaseUrl("https://management.azure.com")).toBe("https://management.azure.com");
  });

  test("secure client blocks absolute, protocol-relative and foreign-origin paths", () => {
    const client = createSecureClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/subscriptions")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("//evil.test/subscriptions")).toThrow("URL origin mismatch");
    expect(() => createSecureClient({ baseUrl: "ftp://management.azure.com" })).toThrow("Unsupported protocol");
    expect(client.buildUrl(API_PATHS.watcher).origin).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot segments, encoded slashes and backslashes", () => {
    const template = API_PATHS.watcher;
    expect(() => fillPath(template, watcherPath("../../subscriptions/other"))).toThrow("Path traversal");
    expect(() => fillPath(template, watcherPath("%2e%2e%2fsubscriptions"))).toThrow("Path traversal");
    expect(() => fillPath(template, watcherPath("..%2f..%2fadmin"))).toThrow("Path traversal");
    expect(() => fillPath(template, watcherPath("..\\..\\admin"))).toThrow("Path traversal");
    expect(() => fillPath(template, watcherPath("nw1\r\nX-Evil: 1"))).toThrow("control character");
  });

  test("keeps benign names working and always encodes them", () => {
    const path = fillPath(API_PATHS.watcher, watcherPath("nw 1/2"));
    expect(path).toContain("/networkWatchers/nw%201%2F2");
    expect(path).not.toContain("../");
    expect(assertSafePathSegment("name", "nw1.name_2")).toBe("nw1.name_2");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitiseJson drops __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse(
      '{"safe":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    );
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(clean, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean.safe).toBe(1);
  });

  test("outgoing JSON bodies are sanitised before they reach fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createSecureClient({ fetch });
    const hostile = JSON.parse('{"tags":{"a":"b"},"__proto__":{"polluted":true}}') as unknown as TagsObject;
    await client.networkWatchersUpdateTags(WATCHER_PARAMS, hostile);
    const sent = calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(sent).toContain('"tags"');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and malformed header names", () => {
    expect(() => assertSafeHeader("X-Test", "value\r\nX-Evil: 1")).toThrow("CRLF");
    expect(() => assertSafeHeader("X-Test", "value\nX-Evil: 1")).toThrow("CRLF");
    expect(() => assertSafeHeader("X-Test", "value\u0000")).toThrow("CRLF");
    expect(() => assertSafeHeader("Bad Name", "value")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("X-Test", "y".repeat(9000))).toThrow("too long");
    expect(assertSafeHeader("X-Test", "safe-value")).toBe("safe-value");
    expect(() => createSecureClient({ headers: { "X-Test": "a\r\nSet-Cookie: evil=1" } })).toThrow("CRLF");
  });

  test("bearer tokens with CRLF never reach the transport", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "tok\r\nX-Evil: 1" });
    await expect(client.networkWatchersListAll({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deep nesting and oversized tool payloads are rejected", () => {
    let deep = "1";
    for (let i = 0; i < 40; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const nested = JSON.parse(deep) as unknown;
    expect(() => sanitizeJson(nested)).toThrow("nesting too deep");
    expect(() => auditToolInput(nested)).toThrow("nesting too deep");
    expect(() => auditToolInput(JSON.parse(`[${"1,".repeat(2500)}1]`))).toThrow("too many nodes");
    expect(() => auditToolInput({ subscriptionId: "s".repeat(5000) })).toThrow("string longer");
  });

  test("adversarial header and path strings are rejected in linear time", () => {
    const started = Date.now();
    expect(() => assertSafeHeader(`${"a".repeat(200_000)}!`, "v")).toThrow("Invalid header name");
    expect(() => assertSafePathSegment("name", `${"../".repeat(100)}etc`)).toThrow("Path traversal");
    expect(() => assertSafePathSegment("name", "a".repeat(200_000))).toThrow("too long");
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and refresh race", () => {
  test("concurrent refreshes share a single provider call", async () => {
    let calls = 0;
    const cache = createTokenCache(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-token-${calls}`;
    });
    const tokens = await Promise.all([cache.get(), cache.get(), cache.get(), cache.get()]);
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    cache.invalidate();
    const refreshed = await cache.get();
    expect(calls).toBe(2);
    expect(refreshed).not.toBe(tokens[0]);
  });

  test("refresh failures and transport errors never echo the token", async () => {
    const cache = createTokenCache(async () => {
      throw new Error("refresh rejected for Bearer supersecret123456");
    });
    const error = await cache.get().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("supersecret123456");
    expect(redact("Authorization: Bearer abcdef123456")).not.toContain("abcdef123456");
    expect(redact("access_token=abcdef123456&x=1")).not.toContain("abcdef123456");

    const failing: FetchLike = async () => {
      throw new Error("upstream said Bearer leakedtoken98765");
    };
    const client = createSecureClient({ fetch: failing, maxRetries: 0 });
    const transport = await client.networkWatchersListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(transport instanceof Error ? transport.message : String(transport)).not.toContain("leakedtoken98765");
  });

  test("MCP tool errors are redacted and inputs audited", async () => {
    const failing: FetchLike = async () => {
      throw new Error("boom Bearer mcpsecret54321");
    };
    const tools = createSecureMcpTools(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", apiVersion: "2017-11-01" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain("mcpsecret54321");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const healthy = createSecureMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "network_watchers_list_all"
    );
    if (!healthy) {
      throw new Error("network_watchers_list_all missing");
    }
    const polluted = await healthy.handler(JSON.parse('{"subscriptionId":"subid","__proto__":{"x":1}}'));
    expect(polluted.isError).toBeUndefined();
    expect(polluted.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
  });
});
