/**
 * Hostile red-team regression suite.
 *
 * Each test encodes one exploit class and asserts that the SDK or MCP server
 * fails closed: SSRF/origin override, path traversal, prototype pollution,
 * CRLF header injection, ReDoS and oversized payloads, and credential leakage
 * plus concurrent OAuth refresh races.
 */
import { describe, expect, it, test } from "bun:test";
import {
  CostExplorerApiError,
  CostExplorerClient,
  appendQuery,
  assertBoundedPayload,
  createClient,
  redactSecrets,
  resolveSameOrigin,
  sanitizeHeaders,
  singleFlight,
  type UpdateAnomalyMonitorRequest,
} from "../src/index";
import { UnsafeInputError } from "../src/security";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://ce.us-east-1.amazonaws.com";
const ARN = "arn:aws:ce::123456789012:anomalymonitor/1234abcd";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/x-amz-json-1.1" } });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function sentBody(call: RecordedCall | undefined): Record<string, unknown> {
  if (call === undefined || call.body === undefined) {
    throw new Error("expected a recorded call with a body");
  }
  return JSON.parse(call.body) as Record<string, unknown>;
}

function deepExpression(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let level = 0; level < depth; level += 1) {
    const child: Record<string, unknown> = {};
    cursor.And = [child];
    cursor = child;
  }
  cursor.Dimensions = { Key: "SERVICE", Values: ["Amazon EC2"] };
  return root;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative, backslash and credential-bearing origins", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => new CostExplorerClient({ baseUrl: "https://user:pass@ce.us-east-1.amazonaws.com" })).toThrow(
      UnsafeInputError
    );
    expect(() => new CostExplorerClient({ baseUrl: "file:///etc/passwd" })).toThrow(UnsafeInputError);
    expect(() => new CostExplorerClient({ region: "evil.example.com/x" })).toThrow(UnsafeInputError);
  });

  test("keeps every SDK endpoint locked to the configured origin", () => {
    const client = createClient();
    const url = new URL(client.buildUrl("/#X-Amz-Target=AWSInsightsIndexService.GetTags"));
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("ce.us-east-1.amazonaws.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects literal and percent-encoded traversal segments", () => {
    expect(() => resolveSameOrigin(BASE, "/../etc/passwd")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/%2e%2e/%2e%2e/etc/passwd")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/a/%2E%2E/b")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/a%2f..%2fb")).toThrow(UnsafeInputError);
    expect(() => resolveSameOrigin(BASE, "/./hidden")).toThrow(UnsafeInputError);
  });

  test("rejects CRLF and NUL bytes smuggled through paths and query parameters", () => {
    expect(() => resolveSameOrigin(BASE, "/ok\r\nHost: evil.example.com")).toThrow(UnsafeInputError);
    expect(() => appendQuery("/#T", { NextToken: "abc\r\nX-Injected: 1" })).toThrow(UnsafeInputError);
    expect(() => appendQuery("/#T", { NextToken: "a\u0000b" })).toThrow(UnsafeInputError);
    expect(appendQuery("/#T", { NextToken: "safe-token" })).toBe("/?NextToken=safe-token#T");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from request bodies", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CostExplorerClient({ fetch });
    const hostile = JSON.parse(
      '{"MonitorArn":"arn:aws:ce::123456789012:anomalymonitor/1","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as UpdateAnomalyMonitorRequest;

    await client.updateAnomalyMonitor(hostile);

    const body = sentBody(calls[0]);
    expect(Object.prototype.hasOwnProperty.call(body, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(body, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(body["MonitorArn"]).toBe("arn:aws:ce::123456789012:anomalymonitor/1");
  });

  test("ignores prototype-polluting query keys", () => {
    const hostile = JSON.parse('{"__proto__":"x","MaxResults":"5"}') as Record<string, string>;
    const result = appendQuery("/#T", hostile);
    expect(result).toBe("/?MaxResults=5#T");
    expect(({} as Record<string, unknown>)["x"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects injected header values and invalid header names", () => {
    expect(() => sanitizeHeaders({ "X-Test": "value\r\nX-Evil: 1" })).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders({ "X-Test": "value\nX-Evil: 1" })).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders({ "Bad Name": "value" })).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders({ "X-Test": "a".repeat(9000) })).toThrow(UnsafeInputError);
    expect(sanitizeHeaders({ "X-Test": "ok" })).toEqual({ "X-Test": "ok" });
  });

  it("refuses to send a request with an injected header", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CostExplorerClient({ fetch });
    await expect(
      client.getTags({ TimePeriod: { Start: "2024-01-01", End: "2024-02-01" } }, {
        headers: { "X-Amz-Security-Token": "abc\r\nX-Evil: 1" },
      })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payload denial of service", () => {
  test("rejects deeply nested expressions quickly instead of recursing", () => {
    const tool = findTool("GetCostAndUsage");
    expect(tool).toBeDefined();
    const started = performance.now();
    const result = tool?.inputSchema.safeParse({
      TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
      Granularity: "DAILY",
      Metrics: ["BlendedCost"],
      Filter: deepExpression(200),
    });
    const elapsed = performance.now() - started;
    expect(result?.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("accepts a moderately nested expression but rejects oversized arrays and strings", () => {
    const tool = findTool("GetCostAndUsage");
    const ok = tool?.inputSchema.safeParse({
      TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
      Granularity: "DAILY",
      Metrics: ["BlendedCost"],
      Filter: { And: [{ Or: [{ Dimensions: { Key: "SERVICE", Values: ["Amazon EC2"] } }] }] },
    });
    expect(ok?.success).toBe(true);

    const tooManyMetrics = tool?.inputSchema.safeParse({
      TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
      Granularity: "DAILY",
      Metrics: Array.from({ length: 500 }, (_item, index) => `Metric${index}`),
    });
    expect(tooManyMetrics?.success).toBe(false);

    const oversizedString = tool?.inputSchema.safeParse({
      TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
      Granularity: "DAILY",
      Metrics: ["x".repeat(200_000)],
    });
    expect(oversizedString?.success).toBe(false);
  });

  test("handler bounds cyclic and deeply nested payloads before parsing", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CostExplorerClient({ fetch });
    const cyclic: Record<string, unknown> = {};
    cyclic["Self"] = cyclic;

    expect(() => assertBoundedPayload(cyclic)).toThrow(/cyclic/);
    await expect(callTool("GetCostAndUsage", cyclic, client)).rejects.toThrow(/cyclic/);

    const nested: Record<string, unknown> = { TimePeriod: { Start: "2024-01-01", End: "2024-02-01" } };
    let cursor = nested;
    for (let level = 0; level < 60; level += 1) {
      const child: Record<string, unknown> = {};
      cursor["Child"] = child;
      cursor = child;
    }
    await expect(callTool("GetCostAndUsage", nested, client)).rejects.toThrow(/nesting exceeds/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: credential leakage and OAuth refresh races", () => {
  test("redacts tokens from error messages and helper output", () => {
    const raw =
      "failed Authorization: Bearer abcdefgh12345678 X-Amz-Security-Token: session-token-value AKIAIOSFODNN7EXAMPLE";
    const error = new CostExplorerApiError(raw, 401, {});
    expect(error.message).not.toContain("abcdefgh12345678");
    expect(error.message).not.toContain("session-token-value");
    expect(error.message).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(error.message).toContain("[REDACTED]");
    expect(redactSecrets("nothing sensitive here")).toBe("nothing sensitive here");
    expect(redactSecrets("aws_session_token=abc123&x=1")).toBe("aws_session_token=[REDACTED]&x=1");
  });

  test("collapses a burst of concurrent refreshes into exactly one OAuth call", async () => {
    let calls = 0;
    const refresh = singleFlight(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    });

    const results = await Promise.all([refresh.run(), refresh.run(), refresh.run()]);
    expect(calls).toBe(1);
    expect(new Set(results).size).toBe(1);

    refresh.invalidate();
    const rotated = await refresh.run();
    expect(calls).toBe(2);
    expect(rotated).not.toBe(results[0]);
  });

  test("does not cache a failed refresh and recovers on the next attempt", async () => {
    let attempts = 0;
    const refresh = singleFlight(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });

    const settled = await Promise.allSettled([refresh.run(), refresh.run()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(await refresh.run()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("keeps a valid ARN flowing through the MCP handler end to end", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CostExplorerClient({ fetch });
    await callTool("ListTagsForResource", { ResourceArn: ARN }, client);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/#X-Amz-Target=AWSInsightsIndexService.ListTagsForResource`);
  });
});
