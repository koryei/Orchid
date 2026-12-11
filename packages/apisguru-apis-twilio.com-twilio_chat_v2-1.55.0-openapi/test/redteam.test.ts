import { describe, expect, test } from "bun:test";
import { AuthTokenCache, redactToken } from "../src/auth";
import { ApiError, TwilioChatClient } from "../src/client";
import { MCP_TOOLS, createSecureMcpServer, redactSecrets } from "../src/mcp";
import { json, mockFetch, offlineClient, ownKey, parsed } from "./redteam-harness";

const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000002";
const accountSid = "AC00000000000000000000000000000000";
const authToken = "super-secret-auth-token-value";

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute and protocol-relative endpoints that override the origin", () => {
    const client = offlineClient();
    expect(() => client.buildUrl("https://evil.test/v2/Services")).toThrow("absolute path");
    expect(() => client.buildUrl("//evil.test/v2/Services")).toThrow("absolute path");
    expect(() => client.buildUrl("/v2/\\evil.test/Services")).toThrow("absolute path");
  });

  test("rejects embedded credentials and non-http protocols", () => {
    const withUserInfo = new URL("https://chat.twilio.com");
    withUserInfo.username = "user";
    withUserInfo.password = "pw";
    expect(() => offlineClient({ baseUrl: withUserInfo.toString() }).buildUrl("/v2/Services")).toThrow(
      "must not embed credentials"
    );
    expect(() => offlineClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v2/Services")).toThrow(
      "Unsupported protocol"
    );
    expect(() => offlineClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/v2/Services")).toThrow(
      "Unsupported protocol"
    );
  });

  test("keeps the configured origin and path prefix for every request", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [] }));
    const client = new TwilioChatClient({ fetch, baseUrl: "https://proxy.test/v2" });
    await client.listService();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proxy.test");
    expect(url.pathname).toBe("/v2/v2/Services");
  });
});

describe("redteam: path traversal in path parameters", () => {
  const hostile = ["../Services", "..%2fServices", "%2e%2e%2fServices", "a/b", "a\\b", "..", "%00", "x?y=1", "x#frag"];

  test("rejects every traversal encoding in a path parameter", () => {
    const client = offlineClient();
    for (const value of hostile) {
      expect(() => client.buildUrl("/v2/Services/{Sid}", { Sid: value })).toThrow("Unsafe path parameter");
    }
  });

  test("rejects traversal before the request reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TwilioChatClient({ fetch, maxRetries: 0 });
    await expect(client.fetchService("../Services")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("rejects empty and oversized path parameters", () => {
    const client = offlineClient();
    expect(() => client.buildUrl("/v2/Services/{Sid}", { Sid: "" })).toThrow("Empty path parameter");
    expect(() => client.buildUrl("/v2/Services/{Sid}", { Sid: "a".repeat(2000) })).toThrow("Path parameter too long");
  });

  test("encodes benign special characters instead of dropping them", () => {
    const url = offlineClient().buildUrl("/v2/Services/{Sid}", { Sid: "alice@example.com" });
    expect(url.pathname).toBe("/v2/Services/alice%40example.com");
    expect(url.origin).toBe("https://chat.twilio.com");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in query maps", () => {
    const client = offlineClient();
    for (const key of ["__proto__", "constructor", "prototype"]) {
      const query = ownKey({}, key, { polluted: true });
      expect(() => client.buildUrl("/v2/Services", {}, query as never)).toThrow("Unsafe query name");
    }
  });

  test("does not pollute Object.prototype through query merging", () => {
    const query = parsed('{"PageSize": 10, "__proto__": {"polluted": true}}');
    expect(() => offlineClient().buildUrl("/v2/Services", {}, query as never)).toThrow("Unsafe query name");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects nested prototype keys inside form bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const client = new TwilioChatClient({ fetch, maxRetries: 0 });
    const form = parsed('{"FriendlyName": {"__proto__": {"polluted": true}}}');
    await expect(client.createService(form as never)).rejects.toThrow("Unsafe form name");
    expect(calls).toHaveLength(0);
  });

  test("hardened MCP server rejects prototype-polluting arguments", async () => {
    const server = createSecureMcpServer(offlineClient());
    const result = await server.callTool("fetch_service", parsed('{"Sid": {"__proto__": {"x": 1}}}'));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe MCP input key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in default headers and in per-call headers", async () => {
    const crlf = offlineClient({ headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(crlf.listService()).rejects.toThrow("Invalid CRLF sequence in header value");
    const perCall = offlineClient();
    await expect(
      perCall.createChannel(serviceSid, { FriendlyName: "x" }, { "X-Twilio-Webhook-Enabled": "true\r\nX: 1" as never })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects header names that are not RFC 7230 tokens", async () => {
    const badName = offlineClient({ headers: { "X Bad\r\nInjected": "1" } });
    await expect(badName.listService()).rejects.toThrow("Invalid header name");
    const protoName = offlineClient({ headers: ownKey({}, "__proto__", "1") as Record<string, string> });
    await expect(protoName.listService()).rejects.toThrow("Invalid header name");
  });

  test("never lets an injected header reach the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [] }));
    const client = new TwilioChatClient({ fetch, maxRetries: 0, headers: { "X-Ok": "fine\r\nX-Evil: 1" } });
    await expect(client.listService()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  const tool = (name: string) => {
    const found = MCP_TOOLS.find((entry) => entry.name === name);
    if (!found) throw new Error(`missing tool ${name}`);
    return found;
  };

  test("rejects an oversized string in linear time", () => {
    const start = Date.now();
    const result = tool("fetch_service").inputSchema.safeParse({ Sid: "a".repeat(200_000) });
    expect(result.success).toBe(false);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  test("rejects deeply nested input without blowing the stack", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 2000; i += 1) nested = { ["k" + i]: nested };
    const start = Date.now();
    const result = tool("update_user_channel").inputSchema.safeParse({
      ServiceSid: serviceSid,
      UserSid: serviceSid,
      ChannelSid: channelSid,
      NotificationLevel: nested,
    });
    expect(result.success).toBe(false);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  test("rejects unknown keys and malformed values", () => {
    const schema = tool("list_binding").inputSchema;
    expect(schema.safeParse({ ServiceSid: serviceSid, extra: "nope" }).success).toBe(false);
    expect(schema.safeParse({ ServiceSid: serviceSid, BindingType: ["not-a-push-type"] }).success).toBe(false);
  });

  test("hardened server refuses oversized arrays and strings before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createSecureMcpServer(new TwilioChatClient({ fetch, maxRetries: 0 }));
    const oversizedArray = await server.callTool("list_binding", {
      ServiceSid: serviceSid,
      BindingType: Array.from({ length: 500 }, () => "gcm"),
    });
    expect(oversizedArray.isError).toBe(true);
    expect(oversizedArray.content[0]?.text).toContain("MCP input array too long");
    const oversizedString = await server.callTool("fetch_service", { Sid: "a".repeat(9000) });
    expect(oversizedString.isError).toBe(true);
    expect(oversizedString.content[0]?.text).toContain("MCP input string too long");
    expect(calls).toHaveLength(0);
  });

  test("hardened server rejects deeply nested arguments", async () => {
    const server = createSecureMcpServer(offlineClient());
    let nested: unknown = "leaf";
    for (let i = 0; i < 100; i += 1) nested = { level: nested };
    const result = await server.callTool("fetch_service", { Sid: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum allowed depth");
  });

  test("client rejects over-deep query structures", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) nested = { level: nested };
    expect(() => offlineClient().buildUrl("/v2/Services", {}, { PageToken: nested as never })).toThrow(
      "maximum allowed depth"
    );
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("ApiError never contains the auth token", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new TwilioChatClient({ fetch, maxRetries: 0, accountSid, authToken });
    const error = await client.fetchService(serviceSid).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("HTTP 401");
    expect(message).not.toContain(authToken);
    expect(message).not.toContain(btoa(`${accountSid}:${authToken}`));
  });

  test("credentials are redacted from log lines", () => {
    const encoded = btoa(`${accountSid}:${authToken}`);
    const client = new TwilioChatClient({ accountSid, authToken, fetch: mockFetch(() => json({})).fetch });
    const line = client.redact(`GET /v2/Services Authorization: Basic ${encoded}`);
    expect(line).not.toContain(encoded);
    expect(line).toContain("[REDACTED]");
    expect(redactSecrets(`Authorization: Basic ${encoded}`)).not.toContain(encoded);
    expect(redactToken(`Authorization: Bearer ${encoded}`)).not.toContain(encoded);
  });

  test("concurrent token refresh calls the provider exactly once", async () => {
    let refreshes = 0;
    const cache = new AuthTokenCache(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 25 }, () => cache.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("a stale 401 cannot invalidate a newer token", async () => {
    let refreshes = 0;
    const cache = new AuthTokenCache(() => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    const first = await cache.get();
    cache.invalidate(first);
    const second = await cache.get();
    expect(second).not.toBe(first);
    cache.invalidate(first);
    expect(await cache.get()).toBe(second);
  });

  test("a failed refresh is not cached and its message is redacted", async () => {
    let attempts = 0;
    const cache = new AuthTokenCache(() => {
      attempts += 1;
      if (attempts === 1) throw new Error("refresh failed for Basic c2VjcmV0OnRva2Vu");
      return "recovered-token";
    });
    const failure = await cache.get().catch((error: unknown) => error);
    expect(failure instanceof Error).toBe(true);
    expect(failure instanceof Error ? failure.message : "").not.toContain("c2VjcmV0OnRva2Vu");
    expect(await cache.get()).toBe("recovered-token");
    expect(attempts).toBe(2);
  });
});
