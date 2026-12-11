import { describe, expect, test } from "bun:test";
import {
  ConcurrentTokenDedupe,
  HardenedOrchidClient,
  assertSafeHeader,
  assertSafeJson,
  createSecureServer,
  redactSecrets,
  type FetchLike,
} from "../src/index";
import { buildSecureSchema } from "../src/secure-mcp";
import { PROJECT_PARAMS } from "./fixtures";

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): FetchLike {
  return async (input, init) => handler(new URL(input instanceof Request ? input.url : String(input)), init);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("red-team: CRLF / header injection", () => {
  test("control characters in header names and values are refused", () => {
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Evil: 1")).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => assertSafeHeader("X-Test", "a\nSet-Cookie: session=1")).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => assertSafeHeader("X Bad: Name", "ok")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("X-Test", "x".repeat(9000))).toThrow("Header value too long");
  });

  test("injected auth and language headers never reach the transport", async () => {
    const fetchImpl = mockFetch(() => json({}));
    expect(() => new HardenedOrchidClient({ fetch: fetchImpl, accessToken: "t\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new HardenedOrchidClient({ fetch: fetchImpl, headers: { "X-A": "v\r\nX-B: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    const client = new HardenedOrchidClient({ fetch: fetchImpl });
    await expect(client.operationsList({ acceptLanguage: "en-US\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("red-team: ReDoS and payload denial of service", () => {
  test("deeply nested, oversized and high-cardinality payloads are refused", () => {
    const deep = JSON.parse("[".repeat(200) + "0" + "]".repeat(200));
    expect(() => assertSafeJson(deep)).toThrow("nesting too deep");
    expect(() => assertSafeJson({ note: "a".repeat(20_000) })).toThrow("string too long");
    const wide: number[] = [];
    for (let index = 0; index < 7_000; index += 1) {
      wide.push(index);
    }
    expect(() => assertSafeJson(wide)).toThrow("too many values");
    expect(() => assertSafeJson({ ok: true }, { maxDepth: 1 })).not.toThrow();
  });

  test("long adversarial strings are rejected by bounded Zod schemas quickly", () => {
    const schema = buildSecureSchema({
      name: "solutions_get",
      description: "get",
      operationId: "Solutions_GetSolution",
      scoped: true,
      params: ["solutionName"],
    });
    const started = Date.now();
    const evil = `${"a".repeat(255)}${"!".repeat(50_000)}`;
    expect(schema.safeParse({ ...PROJECT_PARAMS, solutionName: evil }).success).toBe(false);
    expect(schema.safeParse({ ...PROJECT_PARAMS, solutionName: "dbsolution" }).success).toBe(true);
    expect(schema.safeParse({ ...PROJECT_PARAMS, acceptLanguage: "en\r\nUS" }).success).toBe(false);
    expect(schema.safeParse({ ...PROJECT_PARAMS, pageSize: 10_000 }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("the hardened server reports oversize input as an error result", async () => {
    const server = createSecureServer(new HardenedOrchidClient({ fetch: mockFetch(() => json({})) }));
    const result = await server.callTool("solutions_get", {
      ...PROJECT_PARAMS,
      solutionName: "a".repeat(70_000),
    });
    expect(result.isError).toBe(true);
  });
});

describe("red-team: token leakage and refresh race", () => {
  test("credentials are redacted from error text", () => {
    expect(redactSecrets("failed with Bearer eyJhbGciOi.payload.sig")).toBe(
      "failed with Bearer [redacted]"
    );
    expect(redactSecrets("https://x.test/a?sig=abcdef123")).toContain("sig=[redacted]");
    expect(redactSecrets("blob storage key AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")).toBe(
      "blob storage key [redacted]"
    );
  });

  test("a transport error carrying a token is neutralised in the MCP result", async () => {
    const secret = "sk-live-TOPSECRET-0123456789abcdef";
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected Authorization: Bearer ${secret}`);
    };
    const server = createSecureServer(new HardenedOrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(secret);
    expect(text).toContain("[redacted]");
  });

  test("concurrent refreshes collapse into a single in-flight request", async () => {
    const dedupe = new ConcurrentTokenDedupe();
    let issued = 0;
    const provider = async (): Promise<string> => {
      issued += 1;
      const id = issued;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${id}`;
    };
    const tokens = await Promise.all([
      dedupe.run(provider),
      dedupe.run(provider),
      dedupe.run(provider),
      dedupe.run(provider),
    ]);
    expect(issued).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(await dedupe.run(provider)).toBe("token-2");
  });
});
