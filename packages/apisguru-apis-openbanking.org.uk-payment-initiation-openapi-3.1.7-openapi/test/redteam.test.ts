import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type JsonValue } from "../src/client";
import { createMcpTools } from "../src/mcp";
import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafePathParam,
  leaksSecret,
  redactSecrets,
} from "../src/security";

const BASE = "https://bank.example/open-banking/v3.1/pisp";
const TOKEN = "eyJhbGciOi.PSUPER_SECRET_TOKEN.signature";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SSRF / origin override", () => {
  test("rejects an absolute URL smuggled through a path parameter", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() =>
      client.buildUrl("/domestic-payments/{DomesticPaymentId}", { DomesticPaymentId: "https://evil.example/steal" })
    ).toThrow("Invalid path parameter: DomesticPaymentId");
    const url = client.buildUrl("/domestic-payments/{DomesticPaymentId}", { DomesticPaymentId: "DP_1:8080" });
    expect(url.origin).toBe("https://bank.example");
    expect(url.pathname.startsWith("/open-banking/v3.1/pisp/domestic-payments/")).toBe(true);
  });

  test("rejects protocol-relative, backslash and encoded-slash overrides", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    for (const payload of ["//evil.example/x", "\\\\evil.example\\x", "a%2fb", "a%5Cb", "a%2Fb", "../.."]) {
      expect(() =>
        client.buildUrl("/domestic-payments/{DomesticPaymentId}", { DomesticPaymentId: payload })
      ).toThrow();
    }
  });

  test("rejects non-HTTP and credentialed base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://bank.example" }).buildUrl("/domestic-payments")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/domestic-payments")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@bank.example" })).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://bank.example/?next=evil" })).toThrow(
      "Base URL must not contain a query or fragment"
    );
  });
});

describe("Path traversal", () => {
  test("rejects raw, encoded and unicode traversal sequences", () => {
    const attacks = ["../../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin", "a/b", "a\\b", "a\u0000b", "a\nb"];
    for (const attack of attacks) {
      expect(() => assertSafePathParam("ConsentId", attack)).toThrow("Invalid path parameter: ConsentId");
    }
    expect(assertSafePathParam("ConsentId", "PDC_0001")).toBe("PDC_0001");
  });

  test("rejects oversized path parameters", () => {
    expect(() => assertSafePathParam("ConsentId", "a".repeat(257))).toThrow("Invalid path parameter");
  });

  test("never mutates the request when traversal is attempted", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    await expect(client.getDomesticPayment("../../admin")).rejects.toThrow("Invalid path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("Prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype in a JSON body", () => {
    const protoPayload = JSON.parse('{"Data":{"__proto__":{"polluted":true}}}');
    expect(() => assertSafeJson(protoPayload)).toThrow("forbidden key");
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertSafeJson(ctorPayload)).toThrow("forbidden key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses to send a polluting payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const payload = JSON.parse('{"Data":{"__proto__":{"isAdmin":true}}}') as JsonValue;
    await expect(client.createDomesticPaymentConsent(payload)).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
  });

  test("MCP tool schema rejects polluting bodies and accepts clean ones", () => {
    const { fetch } = mockFetch(() => json({ Data: { ok: true } }));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE }));
    const tool = tools.find((entry) => entry.name === "create_domestic_payment");
    if (!tool) {
      throw new Error("create_domestic_payment tool missing");
    }
    const attack = JSON.parse('{"body":{"__proto__":{"isAdmin":true}}}');
    expect(tool.inputSchema.safeParse(attack).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { Data: { ConsentId: "PDC_1" } } }).success).toBe(true);
  });
});

describe("CRLF / header injection", () => {
  test("rejects CRLF and NUL in FAPI header values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    await expect(client.getDomesticPayment("DP_1", { xFapiInteractionId: "abc\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    await expect(
      client.getDomesticPayment("DP_1", { authorization: `Bearer ${TOKEN}\nX-Injected: 1` })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("rejects header names with separators and values with padding", () => {
    expect(() => assertSafeHeaderName("X-Injected\r\nHost")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("X Bad")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderValue(" value")).toThrow("Invalid whitespace in header value");
    expect(assertSafeHeaderValue("interaction-1")).toBe("interaction-1");
  });

  test("constructor rejects injected default headers", () => {
    expect(() => new OrchidClient({ baseUrl: BASE, headers: { "X-Test": "a\r\nb" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new OrchidClient({ baseUrl: BASE, headers: { "X Test": "a" } })).toThrow("Invalid header name");
  });
});

describe("ReDoS / resource exhaustion", () => {
  test("rejects deeply nested bodies", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { next: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("maximum nesting depth");
  });

  test("rejects oversized node counts, non-finite numbers and non-plain objects", () => {
    const wide = { items: Array.from({ length: 20001 }, () => 1) };
    expect(() => assertSafeJson(wide)).toThrow("maximum node count");
    expect(() => assertSafeJson({ amount: Number.POSITIVE_INFINITY })).toThrow("non-finite number");
    expect(() => assertSafeJson({ when: new Date() })).toThrow("non-plain object");
  });

  test("long adversarial path values are rejected in bounded time", () => {
    const started = Date.now();
    const attack = "a/".repeat(20_000);
    expect(() => assertSafePathParam("ConsentId", attack)).toThrow("Invalid path parameter");
    expect(Date.now() - started).toBeLessThan(250);
  });
});

describe("Token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens from error messages", () => {
    const redacted = redactSecrets(`failed with Authorization: Bearer ${TOKEN}`);
    expect(redacted.includes(TOKEN)).toBe(false);
    expect(redacted).toContain("[REDACTED]");
    expect(leaksSecret(redacted, [TOKEN])).toBe(false);
  });

  test("ApiError never carries the access token", async () => {
    const { fetch } = mockFetch(() => json({ Code: "401", Message: `bad token ${TOKEN}` }, 401));
    const client = new OrchidClient({ fetch, baseUrl: BASE, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.getDomesticPayment("DP_1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(leaksSecret(message, [TOKEN])).toBe(false);
  });

  test("MCP tool errors never echo the token", async () => {
    const { fetch } = mockFetch(() => json({ Code: "401", Message: `unauthorised for ${TOKEN}` }, 401));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE, accessToken: TOKEN, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_file_payment");
    if (!tool) {
      throw new Error("get_file_payment tool missing");
    }
    const result = await tool.handler({ FilePaymentId: "FP_1" });
    expect(result.isError).toBe(true);
    expect(leaksSecret(result.content[0]?.text ?? "", [TOKEN])).toBe(false);
  });

  test("concurrent calls share one token snapshot instead of racing a refresh", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({ Data: { ok: true } });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE, accessToken: "token-0" });
    await Promise.all([
      client.getDomesticPayment("DP_1"),
      client.getDomesticPayment("DP_2"),
      client.getDomesticPayment("DP_3"),
    ]);
    expect(seen).toEqual(["Bearer token-0", "Bearer token-0", "Bearer token-0"]);
  });
});
