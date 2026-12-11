import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type Topic } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  assertSafeJson,
  isBoundedJson,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "../src/security";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(handler: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function build(handler: () => Response = () => json({})): { client: OrchidClient; calls: Recorded[] } {
  const { fetch, calls } = recordingFetch(handler);
  return { client: new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }), calls };
}

describe("red-team: SSRF and origin-override host injection", () => {
  test("rejects base URLs with embedded credentials, non-http protocols and control characters", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "embedded credentials blocked"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com\r\nHost: evil" })).toThrow(
      "control characters blocked"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com?redirect=evil" })).toThrow(
      "query and fragment blocked"
    );
  });

  test("keeps every built URL on the configured origin", () => {
    const { client } = build();
    expect(client.buildUrl("/topics/{topicName}", { topicName: "exampletopic1" }).origin).toBe(
      "https://management.azure.com"
    );
    expect(() => client.buildUrl("/topics/{topicName}", { topicName: "exampletopic1\\..\\..\\evil" })).toThrow(
      "control characters blocked"
    );
    expect(() => client.buildUrl("/topics", { topicName: "@evil.example" })).not.toThrow();
    expect(() => client.buildUrl("/topics/{topicName}")).toThrow("Missing path parameter");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("blocks dot segments, encoded dot segments and double encoding", () => {
    const hostile = ["..", "../", "../../etc/passwd", "%2e%2e", "%2e%2e%2f", "%252e%252e%252f", "topics/../../keys"];
    for (const value of hostile) {
      expect(() => sanitizePathParam("topicName", value, false)).toThrow("path traversal blocked");
    }
  });

  test("blocks encoded slash, backslash and malformed percent-encoding", () => {
    expect(sanitizePathParam("topicName", "a%2Fb", false)).not.toContain("/");
    expect(() => sanitizePathParam("topicName", "a\\b", false)).toThrow("control characters blocked");
    expect(() => sanitizePathParam("topicName", "%zz", false)).toThrow("malformed percent-encoding");
    expect(() => sanitizePathParam("topicName", "", false)).toThrow("Missing path parameter");
    expect(() => sanitizePathParam("topicName", "a".repeat(2048), false)).toThrow("value too long");
  });

  test("scope parameters stay unencoded but reject query and fragment injection", () => {
    expect(sanitizePathParam("scope", "subscriptions/x/resourceGroups/y", true)).toBe(
      "subscriptions/x/resourceGroups/y"
    );
    expect(() => sanitizePathParam("scope", "subscriptions/x?api-version=evil", true)).toThrow(
      "query or fragment injection blocked"
    );
    expect(() => sanitizePathParam("scope", "subscriptions/x#fragment", true)).toThrow(
      "query or fragment injection blocked"
    );
    expect(() => sanitizePathParam("scope", "subscriptions/../../../etc", true)).toThrow("path traversal blocked");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in JSON bodies", () => {
    expect(isBoundedJson(JSON.parse('{"__proto__":{"polluted":true}}'))).toBe(false);
    expect(isBoundedJson(JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}'))).toBe(false);
    expect(isBoundedJson({ tags: { ok: "value" } })).toBe(true);
    expect(() => assertSafeJson({ constructor: { prototype: { polluted: true } } })).toThrow("Unsafe object key");
  });

  test("does not pollute Object.prototype through the SDK request path", async () => {
    const { client, calls } = build(() => json({ name: TOPIC, location: "westus2" }));
    const payload = JSON.parse('{"location":"westus2","tags":{"__proto__":{"polluted":"yes"}}}') as Topic;
    await expect(client.topicsCreateOrUpdate(SUB, RG, TOPIC, payload)).rejects.toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype keys in query parameters", () => {
    const { client } = build();
    const query = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/topics", {}, query)).toThrow("Unsafe query parameter rejected");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in header values and invalid header names", () => {
    expect(() => sanitizeHeaderValue("Bearer token\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\u0000")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("Bearer abc.def")).toBe("Bearer abc.def");
    expect(() => sanitizeHeaderName("X-Injected\r\nHost")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Custom-Header")).toBe("X-Custom-Header");
  });

  test("rejects CRLF in access tokens and custom headers before any request", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const evilToken = new OrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1" });
    await expect(evilToken.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const evilHeader = new OrchidClient({ fetch, headers: { "X-Custom": "a\r\nb" } });
    await expect(evilHeader.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in query values", () => {
    const { client } = build();
    expect(() => client.buildUrl("/topics", {}, { filter: "a\r\nb" })).toThrow("control characters blocked");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("rejects deeply nested and oversized JSON", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      deep = { nested: deep };
    }
    expect(isBoundedJson(deep)).toBe(false);
    expect(isBoundedJson(Array.from({ length: 20 }, () => ({ a: 1 })))).toBe(true);
    expect(isBoundedJson("x".repeat(100_000))).toBe(false);
    expect(isBoundedJson(Object.fromEntries(Array.from({ length: 6000 }, (_v, i) => [`k${i}`, i])))).toBe(false);
    expect(() => assertSafeJson(deep)).toThrow("Payload nesting too deep");
  });

  test("MCP schemas reject oversized and polluted inputs quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    const huge = { location: "westus2", tags: { blob: "y".repeat(200_000) } };
    expect(
      tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC, body: huge }).success
    ).toBe(false);
    const polluted = JSON.parse('{"location":"westus2","tags":{"__proto__":"x"}}');
    expect(
      tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC, body: polluted }).success
    ).toBe(false);
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ subscriptionId: "{".repeat(50_000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP path parameters reject template braces and control characters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_get");
    if (!tool) {
      throw new Error("topics_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, topicName: "{evil}" }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, topicName: "a\r\nb" }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC }).success).toBe(
      true
    );
  });
});

describe("red-team: secret leakage and OAuth refresh races", () => {
  test("redacts bearer tokens, JWTs and key material from MCP error text", async () => {
    const secret = "super-secret-access-token-value";
    const jwt = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    const { fetch } = recordingFetch(() =>
      json({ message: `denied for Bearer ${secret} jwt ${jwt} key1=abcdefghijklmnop` }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0, accessToken: secret }));
    const result = await server.callTool("topics_get", { subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC });
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text.startsWith("401:")).toBe(true);
    expect(text.includes(secret)).toBe(false);
    expect(text.includes("c2lnbmF0dXJlLXZhbHVl")).toBe(false);
    expect(text.includes("abcdefghijklmnop")).toBe(false);
    expect(text).toContain("[REDACTED]");
  });

  test("redacts the access token from SDK error text", () => {
    const secret = "another-secret-token";
    const client = new OrchidClient({ accessToken: secret });
    expect(client.redactSecrets(`failed with Bearer ${secret}`)).toBe("failed with Bearer [REDACTED]");
  });

  test("concurrent requests each carry the bearer token and never share aborted state", async () => {
    let inflight = 0;
    let maxInflight = 0;
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      inflight += 1;
      maxInflight = Math.max(maxInflight, inflight);
      seen.push(new Headers(init?.headers));
      await new Promise((resolve) => setTimeout(resolve, 5));
      inflight -= 1;
      return json({ name: TOPIC, location: "westus2" });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: "race-token" });
    const results = await Promise.all(Array.from({ length: 5 }, () => client.topicsGet(SUB, RG, TOPIC)));
    expect(results).toHaveLength(5);
    expect(maxInflight).toBeGreaterThan(1);
    expect(seen.every((headers) => headers.get("Authorization") === "Bearer race-token")).toBe(true);
  });

  test("a 429 retry race does not leak the token into the ApiError", async () => {
    const secret = "refresh-race-token";
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return calls === 1 ? json({ message: "slow down" }, 429) : json({ message: `rejected Bearer ${secret}` }, 400);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: secret, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.topicsGet(SUB, RG, TOPIC).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.message.includes(secret)).toBe(false);
      expect(client.redactSecrets(error.message).includes(secret)).toBe(false);
    }
    expect(calls).toBe(2);
  });
});
