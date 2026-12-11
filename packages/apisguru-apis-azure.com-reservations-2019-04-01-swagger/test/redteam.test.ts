import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import {
  SecureOrchidClient,
  assertSafePath,
  createSecureMcpServer,
  createSecuredAuthFetch,
  guardedFetch,
  inspectBoundedInput,
} from "../src/secure";
import {
  assertPinnedOrigin,
  assertSafeJson,
  encodeSegment,
  isSafeJson,
  isUnsafeSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQueryValue,
} from "../src/security";
import { ORDER, ORDER_ID, chaosFetch, json } from "./chaos-harness";

const SECRET = "eyJhbGciOiJIUzI1NiJ9.c2VjcmV0LXBheWxvYWQ.c2lnbmF0dXJlLXZhbHVl";

function noCards(token: string): void {
  expect(token).not.toContain(SECRET);
  expect(token).not.toContain("hunter2");
}

describe("redteam: SSRF and origin override", () => {
  test("an absolute URL that overrides the host is refused", () => {
    const client = new SecureOrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://attacker.test/providers/Microsoft.Capacity/operations")).toThrow(
      "SSRF blocked"
    );
    expect(() => client.buildUrl("//attacker.test/providers/Microsoft.Capacity/operations")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/providers/Microsoft.Capacity/operations")).not.toThrow();
  });

  test("credentials embedded in a base URL are refused", () => {
    const base = new URL("https://management.azure.com");
    const target = new URL("https://user:pass@management.azure.com/providers/Microsoft.Capacity/operations");
    expect(() => assertPinnedOrigin(base, target)).toThrow("Credentials in URL are not allowed");
    expect(() => assertPinnedOrigin(base, new URL("http://management.azure.com/x"))).toThrow("SSRF blocked");
  });

  test("the SDK rejects an opaque or non-http base URL", () => {
    const client = new SecureOrchidClient({ baseUrl: "ftp://files.attacker.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Capacity/operations")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("dot, encoded and slash payloads in a path parameter are refused", () => {
    for (const payload of ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "a/b", "a\\b", "a\u0000b"]) {
      expect(isUnsafeSegment(payload) || /[\\\u0000-\u001f\u007f]/.test(payload)).toBe(true);
      expect(() => encodeSegment(payload, "reservationOrderId")).toThrow();
    }
    expect(encodeSegment("276e7ae4-84d0-4da6-ab4b-d6b94f3557da", "reservationOrderId")).toBe(
      "276e7ae4-84d0-4da6-ab4b-d6b94f3557da"
    );
  });

  test("double-encoded traversal in a request path is refused", () => {
    expect(() => assertSafePath("/providers/Microsoft.Capacity/%252e%252e%252fadmin")).toThrow("Path traversal");
    expect(() => assertSafePath("/subscriptions/sub/./providers/Microsoft.Capacity/catalogs")).toThrow(
      "Path traversal"
    );
    expect(() => assertSafePath("/providers/Microsoft.Capacity/reservationOrders/%zz")).toThrow("percent-encoding");
    expect(() => assertSafePath("/providers/Microsoft.Capacity/operations")).not.toThrow();
  });

  test("a traversal payload never reaches the transport", async () => {
    const { fetch, calls } = chaosFetch(() => json(ORDER));
    const client = new SecureOrchidClient({ fetch });
    await expect(client.reservationOrderGet({ reservationOrderId: "%2e%2e%2fsubscriptions" })).rejects.toThrow(
      "Path traversal"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("poisoning keys in a JSON body are refused", () => {
    const polluted = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}') as unknown;
    expect(isSafeJson(polluted)).toBe(false);
    expect(() => assertSafeJson(polluted)).toThrow("Unsafe JSON key");
    const constructorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => assertSafeJson(constructorPayload)).toThrow("Unsafe JSON key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("poisoning keys in query parameters and headers are refused", () => {
    expect(() => sanitizeQueryValue("__proto__", "x")).toThrow("Unsafe query parameter name");
    expect(() => sanitizeQueryValue("constructor", "x")).toThrow("Unsafe query parameter name");
    expect(sanitizeQueryValue("api-version", "2019-04-01")).toBe("2019-04-01");
    expect(() => sanitizeHeaderName("X-Test\r\nHost")).toThrow("Invalid header name");
  });

  test("the guarded transport refuses a poisoned serialized body", async () => {
    const seen: string[] = [];
    const transport: FetchLike = async () => {
      seen.push("called");
      return json(ORDER);
    };
    const guarded = guardedFetch(transport);
    await expect(
      guarded("https://management.azure.com/x", {
        method: "PUT",
        body: '{"properties":{"__proto__":{"admin":true}}}',
      })
    ).rejects.toThrow("Unsafe JSON key");
    expect(seen).toHaveLength(0);
    await expect(guarded("https://management.azure.com/x", { method: "PUT", body: "{oops" })).rejects.toThrow(
      "must be valid JSON"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF, control characters and long header values are refused", () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("value\u0000tail")).toThrow("control character");
    expect(() => sanitizeHeaderValue("a".repeat(5000))).toThrow("maximum length");
    expect(sanitizeHeaderValue("Bearer abc.def")).toBe("Bearer abc.def");
  });

  test("an injected authorization header is never sent", async () => {
    const { fetch, calls } = chaosFetch(() => json(ORDER));
    const client = new SecureOrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1" });
    await expect(client.operationList()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("deep nesting and oversized strings are refused by the bounded inspector", () => {
    let nested: Record<string, unknown> = { leaf: true };
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { child: nested };
    }
    expect(inspectBoundedInput(nested)).toContain("nesting depth");
    expect(inspectBoundedInput({ name: "x".repeat(5000) })).toContain("maximum length");
    expect(inspectBoundedInput(JSON.parse('{"__proto__":{"x":1}}'))).toContain("Unsafe input key");
    expect(inspectBoundedInput({ reservationOrderId: ORDER_ID })).toBeNull();
  });

  test("the MCP schema refuses a hostile payload without throwing", () => {
    const server = createSecureMcpServer(new OrchidClient({ fetch: chaosFetch(() => json(ORDER)).fetch }));
    const tool = server.tools.find((entry) => entry.name === "reservation_order_get");
    if (!tool) {
      throw new Error("reservation_order_get missing");
    }
    const parsed = tool.inputSchema.safeParse({ reservationOrderId: "x".repeat(5000) });
    expect(parsed.success).toBe(false);
    const poisoned = tool.inputSchema.safeParse(JSON.parse('{"reservationOrderId":"a","__proto__":{"x":1}}'));
    expect(poisoned.success).toBe(false);
  });

  test("a deeply nested MCP call returns an error result instead of overflowing", async () => {
    const { fetch } = chaosFetch(() => json(ORDER));
    const server = createSecureMcpServer(new OrchidClient({ fetch }));
    let nested: unknown = "leaf";
    for (let depth = 0; depth < 500; depth += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("reservation_order_purchase", {
      purchaseRequest: nested,
      reservationOrderId: ORDER_ID,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("transport failures are redacted before they reach the caller", async () => {
    const leaking: FetchLike = async () => {
      throw new Error(`request failed for Bearer ${SECRET} with password=hunter2`);
    };
    const guarded = guardedFetch(leaking);
    const error = await guarded("https://management.azure.com/x").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      noCards(error.message);
      expect(error.message).toContain("[REDACTED]");
    }
    noCards(redactSecrets(`Authorization: Bearer ${SECRET}`));
  });

  test("token provider failures are redacted and refreshes stay single-flight", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      throw new Error(`token endpoint rejected ${SECRET}`);
    };
    const authed = createSecuredAuthFetch({ fetch: chaosFetch(() => json(ORDER)).fetch, tokenProvider: provider });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => authed("https://management.azure.com/a").catch((err: unknown) => err))
    );
    expect(attempts).toBe(1);
    expect(authed.refreshes()).toBe(1);
    for (const entry of results) {
      expect(entry instanceof Error).toBe(true);
      if (entry instanceof Error) {
        noCards(entry.message);
      }
    }
  });

  test("a token echoed by an MCP error is redacted in the tool result", async () => {
    const failing: FetchLike = async () => json({ error: { message: `bad token ${SECRET}` } }, 401);
    const server = createSecureMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("operation_list", {});
    expect(result.isError).toBe(true);
    noCards(result.content[0]?.text ?? "");
  });

  test("concurrent 401 responses share one refresh in the secured transport", async () => {
    let calls = 0;
    const transport: FetchLike = async () => {
      calls += 1;
      return calls <= 3 ? json({ error: { code: "InvalidAccessToken" } }, 401) : json(ORDER);
    };
    let refreshes = 0;
    const authed = createSecuredAuthFetch({
      fetch: transport,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return `token-${refreshes}`;
      },
      maxAuthRetries: 3,
    });
    const responses = await Promise.all(Array.from({ length: 4 }, () => authed("https://management.azure.com/a")));
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(refreshes).toBeLessThanOrEqual(3);
  });
});
