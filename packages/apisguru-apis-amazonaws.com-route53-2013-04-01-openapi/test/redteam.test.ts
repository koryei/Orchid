/**
 * Hostile red-team regression suite.
 *
 * Every test drives an attack and asserts it is refused or neutralised:
 * SSRF/origin override, path traversal, prototype pollution, CRLF header
 * injection, ReDoS/oversized/deep payloads against the Zod MCP schemas, and
 * auth-token leakage plus concurrent OAuth refresh races.
 */
import { describe, expect, test } from "bun:test";
import { Route53Client, SDK_ENDPOINTS, type JsonObject } from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
import { assertSafeHeaders, assertSafeStructure, isUnsafeKey, redactSecrets } from "../src/security";
import { callToolSafely, collectInputStrings, hardenTool } from "../src/safe-mcp";
import { HardenedRoute53Client, guardedFetch } from "../src/hardened";
import {
  HEADER_INJECTION,
  ORIGIN_OVERRIDE_PAYLOADS,
  POLLUTION_PAYLOADS,
  SECRET,
  TRAVERSAL_PAYLOADS,
  deepPayload,
  failingFetch,
  recordingFetch,
} from "./support/redteam-fixtures";

const BASE = "https://route53.amazonaws.com";
const HOSTED_ZONE_ID = "Z1D633PJN98FT9";

describe("redteam: SSRF and origin override", () => {
  test("origin-override payloads never escape the configured origin", () => {
    for (const payload of ORIGIN_OVERRIDE_PAYLOADS) {
      let outcome: string;
      try {
        outcome = new URL(resolveSameOrigin(BASE, payload)).origin;
      } catch (error) {
        outcome = `refused: ${(error as Error).message}`;
      }
      expect(outcome.includes("evil.example.com")).toBe(false);
    }
  });

  test("a path parameter cannot smuggle an absolute or protocol-relative URL", () => {
    for (const payload of ["//evil.example.com/x", "https://evil.example.com/x", "/\\evil.example.com"]) {
      let encoded = "";
      try {
        encoded = encodePathParam(payload);
      } catch {
        encoded = "refused";
      }
      expect(encoded.includes("/")).toBe(false);
      expect(encoded.includes("\\")).toBe(false);
    }
    const client = new Route53Client({ baseUrl: BASE });
    expect(() => client.buildUrl("//evil.example.com/2013-04-01")).toThrow(/foreign origin/);
  });

  test("the configured origin wins even when the path looks absolute", () => {
    const client = new Route53Client({ baseUrl: BASE });
    const url = new URL(client.buildUrl("/2013-04-01/hostedzone/%2F%2Fevil.example.com"));
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("route53.amazonaws.com");
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded, double-encoded and backslash traversal are all refused", () => {
    for (const payload of TRAVERSAL_PAYLOADS) {
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter/);
      expect(() => fillPath("/2013-04-01/hostedzone/{Id}", { Id: payload })).toThrow();
    }
  });

  test("a traversal attempt through the SDK never reaches fetch", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new Route53Client({ fetch });
    await expect(client.getHostedZone({ Id: "../../etc/passwd" })).rejects.toThrow(
      /Unsafe path parameter/
    );
    expect(calls).toHaveLength(0);
  });

  test("ARN-like values stay usable as one encoded segment", () => {
    const arn = "arn:aws:route53:::hostedzone/Z1D633PJN98FT9";
    const encoded = encodePathParam(arn);
    expect(encoded).toBe(encodeURIComponent(arn));
    expect(encoded.includes("/")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are detected and refused", () => {
    expect(isUnsafeKey("__proto__")).toBe(true);
    expect(isUnsafeKey("constructor")).toBe(true);
    expect(isUnsafeKey("prototype")).toBe(true);
    expect(isUnsafeKey("safeKey")).toBe(false);
    for (const payload of POLLUTION_PAYLOADS) {
      expect(() => assertSafeStructure(payload)).toThrow(/unsafe object key/);
    }
  });

  test("polluting query keys are refused before a URL is built", () => {
    const params = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => appendQuery("/2013-04-01/hostedzone", params)).toThrow(/unsafe object key/);
  });

  test("a polluting MCP payload cannot alter Object.prototype", async () => {
    const payload = JSON.parse('{"Id":"Z1D633PJN98FT9","__proto__":{"polluted":true}}') as JsonObject;
    await expect(callToolSafely("GetHostedZone", payload)).rejects.toThrow(/unsafe object key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF, LF, NUL and malformed header names are refused", () => {
    for (const header of HEADER_INJECTION) {
      expect(() => assertSafeHeaders({ [header.name]: header.value })).toThrow(/Unsafe header/);
    }
    expect(assertSafeHeaders({ "X-Trace": "clean-value" })).toEqual({ "X-Trace": "clean-value" });
  });

  test("the hardened client refuses injected headers before any request", () => {
    expect(() => new HardenedRoute53Client({ headers: { "X-Bad": "a\r\nb" } })).toThrow(
      /Unsafe header/
    );
    expect(() =>
      new HardenedRoute53Client({ headers: { "X-Bad\r\nX-Injected": "1" } })
    ).toThrow(/Unsafe header/);
  });

  test("query values with CRLF are refused so they cannot split a request", () => {
    expect(() => appendQuery("/2013-04-01/hostedzone", { marker: "a\r\nX: 1" })).toThrow(
      /Unsafe query value/
    );
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("deep nesting is refused without a stack overflow", () => {
    expect(() => assertSafeStructure(deepPayload(64))).toThrow(/nesting depth/);
    expect(() => assertSafeStructure(deepPayload(4))).not.toThrow();
  });

  test("node floods and oversized strings are refused", () => {
    expect(() => assertSafeStructure(Array.from({ length: 6000 }, () => "x"))).toThrow(/node count/);
    expect(() => assertSafeStructure({ comment: "x".repeat(300_000) })).toThrow(/maximum length/);
  });

  test("the MCP schema rejects hostile payloads in bounded time", () => {
    const tool = findTool("CreateHostedZone");
    if (tool === undefined) {
      throw new Error("CreateHostedZone tool is missing");
    }
    const hostile = {
      Name: "x".repeat(200_000),
      CallerReference: "r",
      HostedZoneConfig: { Comment: "y".repeat(200_000) },
    };
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse(hostile);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(parsed.success).toBe(false);
  });

  test("a hardened tool refuses a deep payload before the schema runs", async () => {
    const tool = findTool("GetHostedZone");
    if (tool === undefined) {
      throw new Error("GetHostedZone tool is missing");
    }
    const hardened = hardenTool(tool);
    await expect(hardened.handler(deepPayload(64))).rejects.toThrow(/nesting depth/);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("secrets are redacted from error text and fetch failures", async () => {
    const redacted = redactSecrets(`authorization failed for Bearer ${SECRET}`);
    expect(redacted.includes(SECRET)).toBe(false);
    expect(redacted).toContain("[redacted]");

    const guarded = guardedFetch(failingFetch(`boom Bearer ${SECRET}`), [SECRET]);
    let message = "";
    try {
      await guarded(`${BASE}/2013-04-01/hostedzone`);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message.includes(SECRET)).toBe(false);
  });

  test("MCP errors never echo input values back to the caller", async () => {
    const { fetch } = recordingFetch();
    const client = new Route53Client({ fetch });
    let message = "";
    try {
      await callToolSafely("GetChange", { Id: `${SECRET}/../x` }, client);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("Unsafe path parameter");
    expect(message.includes(SECRET)).toBe(false);
    expect(collectInputStrings({ Id: SECRET })).toEqual([SECRET]);
  });

  test("concurrent token refreshes collapse into one provider call", async () => {
    const client = new HardenedRoute53Client({ fetch: recordingFetch().fetch });
    let calls = 0;
    const provider = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 1));
      return `token-${calls}`;
    };
    const results = await Promise.all(Array.from({ length: 8 }, () => client.refreshToken(provider)));
    expect(calls).toBe(1);
    for (const result of results) {
      expect(result).toBe("token-1");
    }
    expect(client.token).toBe("token-1");
  });

  test("a hostile refreshed token is refused and never stored", async () => {
    const client = new HardenedRoute53Client({ fetch: recordingFetch().fetch });
    await expect(client.refreshToken(async () => "bad\r\nX-Injected: 1")).rejects.toThrow(
      /Unsafe header/
    );
    expect(client.token).toBeNull();
  });

  test("a failed refresh is redacted and does not poison later refreshes", async () => {
    const client = new HardenedRoute53Client({
      fetch: recordingFetch().fetch,
      headers: { "X-Api-Key": SECRET },
    });
    let message = "";
    try {
      await client.refreshToken(async () => {
        throw new Error(`refresh rejected for ${SECRET}`);
      });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message.includes(SECRET)).toBe(false);
    expect(await client.refreshToken(async () => "good-token")).toBe("good-token");
  });

  test("every MCP tool still exposes a real schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});
