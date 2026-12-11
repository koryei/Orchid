import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import {
  HostileInputError,
  createHardenedClient,
  createHardenedMcpServer,
  sanitizeHeaders,
} from "../src/hardened";
import {
  assertSafeKeys,
  encodePathParam,
  redact,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  validatePayload,
} from "../src/security";
import { NS_PARAMS, deferred, harness, json, tick } from "./chaos-helpers";

const TOKEN = "super-secret-bearer-token-1234";

describe("redteam: SSRF and origin override", () => {
  test("backslash and scheme overrides cannot escape the configured origin", () => {
    const client = new OrchidClient();
    expect(client.buildUrl("//evil.test/steal").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("https://evil.test/steal").origin).toBe("https://management.azure.com");
    const hardened = createHardenedClient();
    expect(() => hardened.buildUrl("\\\\evil.test\\steal")).toThrow("Invalid character in request path");
    expect(() => hardened.buildUrl("/queues/%2e%2e%2fadmin")).toThrow(HostileInputError);
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments stay inside the resource path and pre-encoded traversal is refused", async () => {
    const h = harness(() => json({}));
    const client = new OrchidClient({ fetch: h.fetch });
    await client.queuesGet({ ...NS_PARAMS, queueName: "../../etc/passwd" });
    const url = new URL(h.calls[0]?.url ?? "");
    expect(url.pathname).toContain("..%2F..%2Fetc%2Fpasswd");
    expect(url.pathname.split("/")).not.toContain("etc");
    expect(() => encodePathParam("queueName", "%2e%2e%2fadmin")).toThrow("pre-encoded");
    expect(() => encodePathParam("queueName", "..\\..\\windows")).toThrow("backslash");
    expect(() => encodePathParam("queueName", "q\u0000x")).toThrow("NUL");
  });
});

describe("redteam: prototype pollution", () => {
  test("inherited properties are ignored and __proto__ payloads are rejected", async () => {
    const h = harness(() => json({}));
    const client = new OrchidClient({ fetch: h.fetch });
    const hostile = JSON.parse('{"__proto__":{"queueName":"evil"}}') as object;
    await expect(client.queuesGet(hostile as never)).rejects.toThrow("Missing required path parameter");
    expect(({} as Record<string, unknown>).queueName).toBeUndefined();
    const hardened = createHardenedClient({ fetch: h.fetch });
    await expect(
      hardened.queuesCreateOrUpdate({ ...NS_PARAMS, queueName: "q" }, JSON.parse('{"__proto__":{"x":1}}'))
    ).rejects.toThrow("Rejected unsafe object key");
    expect(() => assertSafeKeys(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toThrow(
      "Rejected unsafe object key"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names, values and bearer tokens cannot smuggle extra headers", async () => {
    expect(() => sanitizeHeaderValue("v\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderName("X-Evil\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaders({ "X-Test": "ok\nX-Evil: 1" })).toThrow("Invalid CRLF sequence");
    const h = harness(() => json({}));
    const client = createHardenedClient({ fetch: h.fetch, accessToken: `good\r\nX-Evil: 1` });
    await expect(client.namespacesGet(NS_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(h.calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deep nesting, huge strings and giant bodies are bounded", () => {
    let nested: unknown = 1;
    for (let index = 0; index < 12; index += 1) {
      nested = { child: nested };
    }
    expect(() => assertSafeKeys(nested)).toThrow("nesting exceeds");
    expect(() => validatePayload("x".repeat(70_000))).toThrow("Payload exceeds the supported size");
    expect(() => validatePayload(JSON.stringify({ value: "a".repeat(5_000) }))).toThrow(
      "Payload string exceeds"
    );
    const start = Date.now();
    expect(() => validatePayload(JSON.stringify({ value: `${"a".repeat(4_000)}!` }))).not.toThrow();
    expect(Date.now() - start).toBeLessThan(500);
  });

  test("the hardened MCP server rejects oversized tool input before the SDK", async () => {
    const h = harness(() => json({}));
    const server = createHardenedMcpServer(createHardenedClient({ fetch: h.fetch }));
    const result = await server.callTool("queues_get", { ...NS_PARAMS, queueName: "a".repeat(5_000) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(h.calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("bearer tokens never appear in surfaced error messages", async () => {
    const failing = harness(() => {
      throw new Error(`socket hang up while sending Bearer ${TOKEN}`);
    });
    const client = createHardenedClient({ fetch: failing.fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.namespacesGet(NS_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[redacted]");
    }
    expect(redact(`Authorization: Bearer ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("concurrent refreshes share one token and a hostile refreshed token is refused", async () => {
    const gate = deferred<string>();
    let refreshes = 0;
    const h = harness(() => json(NS_PARAMS));
    const client = createHardenedClient({
      fetch: h.fetch,
      tokenProvider: {
        getToken: () => {
          refreshes += 1;
          return gate.promise;
        },
      },
    });
    const pending = [client.accessToken(), client.accessToken(), client.accessToken()];
    await tick();
    expect(refreshes).toBe(1);
    gate.resolve("fresh-token");
    const tokens = await Promise.all(pending);
    expect(tokens).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
    expect(refreshes).toBe(1);
    const hostile = createHardenedClient({
      fetch: h.fetch,
      tokenProvider: { getToken: async () => "evil\r\nX-Injected: 1" },
    });
    await expect(hostile.accessToken()).rejects.toThrow("Invalid CRLF sequence");
    expect(h.calls).toHaveLength(0);
  });
});
