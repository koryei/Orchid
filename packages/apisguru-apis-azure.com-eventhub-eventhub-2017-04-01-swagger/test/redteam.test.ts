import { describe, expect, test } from "bun:test";
import {
  EventHubClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  assertSafeJson,
  encodeSegment,
  guardPayload,
  normalizePath,
  parseBaseUrl,
  redactSecrets,
} from "../src/security";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg-eventhub";
const NS = "sdk-Namespace-5849";
const HUB = "sdk-EventHub-10";

const REJECTED_BASE_URLS = [
  "javascript:alert(1)",
  "file:///etc/passwd",
  "ftp://management.azure.com",
  "https://user:pass@management.azure.com",
  "https://management.azure.com/?next=https://evil.test",
  "https://management.azure.com/#fragment",
  "https://management.azure.com/\r\nX-Injected: 1",
];

const TRAVERSAL_PAYLOADS = [
  "../secrets",
  "..",
  ".",
  "a/b",
  "a\\b",
  "%2e%2e",
  "%2e%2e%2f",
  "%2E%2E%5C",
  "..%2fadmin",
  "%252e%252e%252f",
  "ns\u0000injected",
  "ns\r\nX-Injected: 1",
];

describe("red-team: SSRF and origin override", () => {
  test("rejects credential, scheme, query and control-character base URLs", () => {
    for (const payload of REJECTED_BASE_URLS) {
      expect(() => parseBaseUrl(payload)).toThrow();
    }
    expect(parseBaseUrl("https://management.azure.com").origin).toBe("https://management.azure.com");
  });

  test("every request stays pinned to the configured origin, whatever the host", () => {
    const client = new EventHubClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/providers/Microsoft.EventHub/operations").origin).toBe(
      "https://management.azure.com"
    );
    expect(() => client.buildUrl("//evil.test/providers")).toThrow("Protocol-relative request path rejected");
    expect(() => client.buildUrl("/providers#@evil.test")).toThrow(
      "Request path must not contain a query or fragment"
    );
    const alternate = new EventHubClient({ baseUrl: "https://management.azure.com.evil.test" });
    expect(alternate.buildUrl("/providers").origin).toBe("https://management.azure.com.evil.test");
    expect(() => alternate.buildUrl("//management.azure.com/providers")).toThrow(
      "Protocol-relative request path rejected"
    );
  });

  test("a poisoned path cannot escape the trusted origin at request time", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listNamespaces("//evil.test")).rejects.toThrow("Path traversal segment rejected");
    await expect(client.listNamespaces("..")).rejects.toThrow("Path traversal segment rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("rejects raw, encoded and double-encoded traversal segments", () => {
    for (const payload of TRAVERSAL_PAYLOADS) {
      expect(() => encodeSegment("namespaceName", payload)).toThrow();
    }
    expect(encodeSegment("namespaceName", "sdk-Namespace-5849")).toBe("sdk-Namespace-5849");
  });

  test("rejects dot segments and backslashes smuggled through a request path", () => {
    expect(() => normalizePath("/subscriptions/../../secrets")).toThrow("Path traversal segment rejected");
    expect(() => normalizePath("/subscriptions/%2e%2e/secrets")).toThrow("Path traversal segment rejected");
    expect(() => normalizePath("/subscriptions\\..\\secrets")).toThrow("Invalid backslash in request path");
    expect(() => normalizePath("/subscriptions/\r\nX-Injected: 1")).toThrow(
      "Invalid control character in request path"
    );
    expect(normalizePath("subscriptions/ok")).toBe("/subscriptions/ok");
  });

  test("the SDK refuses traversal parameters before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.getEventHub(SUB, RG, NS, "../../admin")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getConsumerGroup(SUB, RG, NS, HUB, "%2e%2e")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in payloads", () => {
    const hostile = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}') as Record<string, unknown>;
    expect(() => assertSafeJson(hostile)).toThrow("Unsafe object key rejected: __proto__");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<string, unknown>;
    expect(() => assertSafeJson(nested)).toThrow("Unsafe object key rejected: constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluting query keys and headers, and exotic payload prototypes", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.EventHub/operations", hostileQuery)).toThrow(
      "Unsafe object key rejected: __proto__"
    );
    expect(() => createClient({ fetch, headers: { constructor: "x" } })).toThrow(
      "Unsafe object key rejected: constructor"
    );
    class Evil {
      readonly injected = true;
    }
    await expect(
      client.createOrUpdateEventHub(SUB, RG, NS, HUB, new Evil() as unknown as { properties?: object })
    ).rejects.toThrow("Unsupported payload object type");
  });

  test("the MCP guard rejects polluting tool input before Zod runs", () => {
    expect(guardPayload(JSON.parse('{"__proto__":{"x":1}}'))).toBe("Unsafe object key rejected: __proto__");
    expect(guardPayload(JSON.parse('{"a":{"prototype":{"x":1}}}'))).toBe("Unsafe object key rejected: prototype");
    expect(guardPayload({ ok: true })).toBeUndefined();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in tokens, custom headers and header names", async () => {
    expect(() => createClient({ token: "abc\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => createClient({ headers: { "X-Custom": "a\nb" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => createClient({ headers: { "X-Bad Name": "v" } })).toThrow("Invalid header name");
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, token: "safe-token" });
    await client.listOperations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer safe-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("red-team: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects oversized and deeply nested payloads without blowing the stack", () => {
    let deep: Record<string, unknown> = {};
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("Payload nesting too deep");

    const huge: Record<string, number> = {};
    for (let i = 0; i < 10_050; i += 1) {
      huge[`k${i}`] = i;
    }
    expect(() => assertSafeJson(huge)).toThrow("Payload too large");

    let toolDeep: unknown = {};
    for (let i = 0; i < 64; i += 1) {
      toolDeep = { nested: toolDeep };
    }
    expect(guardPayload(toolDeep)).toBe("Payload nesting too deep");
  });

  test("MCP schemas bound long strings and pathological input fails fast", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const oversized = await server.callTool("namespaces_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: "n".repeat(5_000),
    });
    expect(oversized.isError).toBe(true);

    const started = performance.now();
    const pathological = await server.callTool("namespaces_get", {
      subscriptionId: "a".repeat(2_000),
      resourceGroupName: "b".repeat(2_000),
      namespaceName: "c".repeat(2_000),
    });
    expect(pathological.isError).toBe(true);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("red-team: auth token leakage and OAuth refresh races", () => {
  test("never leaks the bearer token into error messages", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ message: `leaked ${token}` }, 401));
    const client = createClient({ fetch, token, maxRetries: 0 });
    const error = await client.listNamespaces(SUB).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(token);
    expect(message).toContain("401");

    const server = createMcpServer(client);
    const result = await server.callTool("namespaces_list", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });

  test("redacts bearer tokens and SAS keys from diagnostics", () => {
    const redacted = redactSecrets(
      "Authorization: Bearer abc.def.ghi SharedAccessKey=abcdef123456 sig=zzz",
      "abc.def.ghi"
    );
    expect(redacted).not.toContain("abc.def.ghi");
    expect(redacted).not.toContain("abcdef123456");
    expect(redacted).toContain("[REDACTED]");
  });

  test("concurrent requests share a single token refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: provider });
    await Promise.all([
      client.listNamespaces(SUB),
      client.listNamespaces(SUB),
      client.listNamespaces(SUB),
      client.listNamespaces(SUB),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a rejected refresh is not cached and cannot poison later requests", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "fresh-token";
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: provider, maxRetries: 0 });
    await expect(client.listNamespaces(SUB)).rejects.toThrow("refresh failed");
    await client.listNamespaces(SUB);
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });
});
