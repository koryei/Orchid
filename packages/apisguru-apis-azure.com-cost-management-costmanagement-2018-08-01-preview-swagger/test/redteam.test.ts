import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { assertHeaderName, redact, sanitizeHeaderValue, type FetchLike, type TokenProvider } from "../src/http";
import {
  MAX_JSON_DEPTH,
  MAX_PARAM_LENGTH,
  buildRequestUrl,
  isWithinJsonLimits,
  normalizeBaseUrl,
} from "../src/guard";
import { fill, isSafePathSegment } from "../src/endpoints";
import { createMcpServer } from "../src/mcp";

interface Call {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

interface Harness {
  fetch: FetchLike;
  calls: Call[];
}

function harness(handler: (call: Call, index: number) => Response | Promise<Response> = () => json({ value: [] })): Harness {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: Call = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return handler(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Run `fn` and return the message it refused with (empty when it did not throw). */
function refusal(fn: () => unknown): string {
  try {
    fn();
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

async function asyncRefusal(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

const SUB = "55312978-ba1b-415c-9304-c6b9c43c0481";
const RG = "my-rg";

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL carrying embedded credentials", () => {
    expect(refusal(() => new OrchidClient({ baseUrl: "https://user:secret@management.azure.com" }))).toContain(
      "must not contain credentials"
    );
    expect(refusal(() => normalizeBaseUrl("https://evil.test@management.azure.com"))).toContain(
      "must not contain credentials"
    );
  });

  test("rejects absolute and scheme-relative request paths", () => {
    const client = new OrchidClient({ fetch: harness().fetch });
    expect(refusal(() => client.buildUrl("https://evil.test/steal"))).toContain("must be relative to the base URL");
    expect(refusal(() => client.buildUrl("//evil.test/steal"))).toContain("must not override the origin");
    expect(refusal(() => client.buildUrl("/x\\@evil.test"))).toContain("backslashes");
    expect(refusal(() => client.buildUrl("/x\r\nHost: evil.test"))).toContain("control characters");
  });

  test("never lets a hostile path change the origin of the built URL", () => {
    const url = buildRequestUrl("https://management.azure.com", `/subscriptions/${SUB}/x`, "2018-08-01-preview", {
      $top: 1,
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/x`);
    expect(url.searchParams.get("$top")).toBe("1");
    const tricky = buildRequestUrl("https://management.azure.com", "/@evil.test/x", "v", {});
    expect(tricky.origin).toBe("https://management.azure.com");
    expect(tricky.pathname).toBe("/@evil.test/x");
    expect(refusal(() => buildRequestUrl("https://management.azure.com", "//evil.test/x", "v", {}))).toContain(
      "must not override the origin"
    );
    expect(refusal(() => normalizeBaseUrl("sub  https://evil.test"))).toContain("whitespace");
    expect(refusal(() => normalizeBaseUrl("javascript:alert(1)"))).toContain("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded slashes and encoded dot segments", () => {
    for (const hostile of ["..", ".", "../admin", "a%2Fb", "a%2fb", "a%5Cb", "a%2e%2e", "%2e%2e%2fadmin"]) {
      expect(isSafePathSegment(hostile)).toBe(false);
    }
    expect(isSafePathSegment("AWSBillingAccount-1")).toBe(true);
  });

  test("fill() refuses traversal payloads in path parameters", () => {
    const template = "/subscriptions/{subscriptionId}/x/{reportName}";
    expect(refusal(() => fill(template, { subscriptionId: SUB, reportName: "../../admin" }))).toContain(
      "must not contain a slash"
    );
    expect(refusal(() => fill(template, { subscriptionId: SUB, reportName: ".." }))).toContain("dot segment");
    expect(refusal(() => fill(template, { subscriptionId: SUB, reportName: "%2e%2e%2fadmin" }))).toContain(
      "encoded separators"
    );
    expect(refusal(() => fill(template, { subscriptionId: SUB, reportName: "a\u0000b" }))).toContain(
      "control characters"
    );
    expect(fill(template, { subscriptionId: SUB, reportName: "Report 1" })).toBe(
      `/subscriptions/${SUB}/x/Report%201`
    );
  });

  test("MCP path parameters reject traversal before any request is issued", async () => {
    const { fetch, calls } = harness();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reports_get", { subscriptionId: SUB, reportName: "../../admin" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input")).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("ignores inherited scope values and refuses prototype keys", () => {
    const polluted = JSON.parse('{"__proto__":{"subscriptionId":"attacker"}}') as Record<string, unknown>;
    expect(refusal(() => fill("/subscriptions/{subscriptionId}/alerts", polluted))).toContain(
      "Missing path parameter"
    );
    expect(refusal(() => fill("/x/{__proto__}", JSON.parse('{"__proto__":"x"}')))).toContain(
      "Forbidden path parameter"
    );
    expect(fill("/subscriptions/{subscriptionId}/alerts", { subscriptionId: SUB })).toBe(
      `/subscriptions/${SUB}/alerts`
    );
  });

  test("refuses prototype-polluting query keys", () => {
    const client = new OrchidClient({ fetch: harness().fetch });
    const query = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(refusal(() => client.buildUrl("/x", query))).toContain("Forbidden query parameter");
    expect(refusal(() => client.buildUrl("/x", { constructor: "polluted" }))).toContain(
      "Forbidden query parameter"
    );
    expect(refusal(() => client.buildUrl("/x", { prototype: "polluted" }))).toContain("Forbidden query parameter");
  });

  test("a hostile JSON body never reaches Object.prototype", async () => {
    const { fetch, calls } = harness();
    const client = new OrchidClient({ fetch });
    const body = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as { properties?: Record<string, unknown> };
    await client.alertsUpdateSubscriptionAlertStatus({ subscriptionId: SUB, alertId: "a1" }, body);
    expect(calls).toHaveLength(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and NUL in header values", () => {
    expect(refusal(() => sanitizeHeaderValue("ok\r\nX-Evil: 1"))).toContain("Invalid CRLF sequence");
    expect(refusal(() => sanitizeHeaderValue("ok\nX-Evil: 1"))).toContain("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("ok-value")).toBe("ok-value");
  });

  test("rejects header names that could split the header block", () => {
    expect(refusal(() => assertHeaderName("X-Evil: 1"))).toContain("Invalid header name");
    expect(refusal(() => assertHeaderName("X-Evil\r\nInjected"))).toContain("Invalid header name");
    expect(refusal(() => assertHeaderName("X Good"))).toContain("Invalid header name");
    expect(assertHeaderName("X-Good_Header")).toBe("X-Good_Header");
  });

  test("a CRLF header name never reaches fetch", async () => {
    const { fetch, calls } = harness();
    const client = new OrchidClient({ fetch, headers: { "X-Trace\r\nX-Evil": "1" } });
    expect(await asyncRefusal(() => client.operationsList())).toContain("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("a CRLF token provider value is refused before the request", async () => {
    const { fetch, calls } = harness();
    const provider: TokenProvider = async () => "token\r\nX-Evil: 1";
    const client = new OrchidClient({ fetch, tokenProvider: provider });
    expect(await asyncRefusal(() => client.operationsList())).toContain("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload limits", () => {
  test("oversized query text is refused and long path values stay one segment", () => {
    const client = new OrchidClient({ fetch: harness().fetch });
    const huge = "a".repeat(MAX_PARAM_LENGTH + 1);
    expect(refusal(() => client.buildUrl("/x", { $filter: huge }))).toContain("too long");
    expect(fill("/x/{reportName}", { reportName: huge })).toBe(`/x/${huge}`);
  });

  test("isWithinJsonLimits rejects deep nesting, huge payloads and cycles", () => {
    const root: Record<string, unknown> = {};
    let deep = root;
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      const next: Record<string, unknown> = {};
      deep.child = next;
      deep = next;
    }
    expect(isWithinJsonLimits(root)).toBe(false);
    expect(isWithinJsonLimits(Array.from({ length: 40 }, () => ({ a: 1 })))).toBe(true);
    expect(isWithinJsonLimits(new Array(100_000).fill(1))).toBe(false);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(isWithinJsonLimits(cyclic)).toBe(false);
  });

  test("a deeply nested MCP payload is refused without a stack overflow", async () => {
    const { fetch, calls } = harness();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const nested = JSON.parse(`${"[".repeat(200)}1${"]".repeat(200)}`) as unknown;
    const result = await server.callTool("query_subscription", { subscriptionId: SUB, body: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input")).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("an oversized filter value is refused quickly (no catastrophic backtracking)", async () => {
    const { fetch } = harness();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = performance.now();
    const result = await server.callTool("alerts_list", { subscriptionId: SUB, filter: "a".repeat(5000) });
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  const SECRET = "super-secret-token-value";

  test("redact strips bearer credentials and secret parameters", () => {
    const message = `failed with Authorization: Bearer ${SECRET} and token=${SECRET}`;
    const clean = redact(message, [SECRET]);
    expect(clean).not.toContain(SECRET);
    expect(clean).toContain("[REDACTED]");
  });

  test("network errors never echo the access token", async () => {
    const fetchImpl: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      throw new Error(`connect ECONNREFUSED with ${header}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const message = await asyncRefusal(() => client.operationsList());
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain(SECRET);
  });

  test("MCP error results never echo the token or the request URL", async () => {
    const fetchImpl: FetchLike = async () => json({ error: { message: `bad token ${SECRET}` } }, 401);
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const server = createMcpServer(client);
    const result = await server.callTool("alerts_list", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(SUB);
    expect(text.startsWith("401:")).toBe(true);
  });

  test("concurrent 401s share exactly one refresh under a slow provider", async () => {
    let issued = 0;
    let inFlight = 0;
    let maxInFlight = 0;
    const provider: TokenProvider = async () => {
      issued += 1;
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      const value = `token-${issued}`;
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return value;
    };
    const { fetch } = harness((call) =>
      call.headers.get("Authorization") === "Bearer token-2" ? json({ value: [] }) : json({ error: {} }, 401)
    );
    const client = new OrchidClient({ fetch, tokenProvider: provider, baseDelayMs: 1 });
    const results = await Promise.all([1, 2, 3, 4, 5, 6].map(() => client.operationsList()));
    expect(results).toHaveLength(6);
    expect(issued).toBe(2);
    expect(maxInFlight).toBe(1);
  });
});
