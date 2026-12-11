import { describe, expect, test } from "bun:test";
import {
  MigrationHubStrategyApiError,
  MigrationHubStrategyClient,
  createClient,
} from "../src/client";
import { sanitizeRecord } from "../src/guard";
import { findTool, callTool } from "../src/mcp";
import { withSingleFlightToken } from "../src/oauth";
import type { StartImportFileTaskRequest } from "../src/types";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { BASE, mockTransport, type RecordedCall } from "./helpers/mock-http";

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function bodyOf(call: RecordedCall): Record<string, unknown> {
  return JSON.parse(call.body ?? "{}") as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and dot-segment origin escapes", () => {
    const client = createClient();

    expect(() => client.buildUrl("//evil.example.com/collect")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/collect")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%2e%2e/%2e%2e/admin")).toThrow(/traversal/);
    expect(() => client.buildUrl("/./x")).toThrow(/traversal/);
    expect(() => resolveSameOrigin(BASE, "/a\r\nHost: evil.example.com")).toThrow(
      /control characters/
    );
    expect(client.buildUrl("/get-portfolio-summary")).toBe(`${BASE}/get-portfolio-summary`);
  });

  test("a hostile path never reaches the transport", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const client = new MigrationHubStrategyClient({ fetch: transport.fetch, maxRetries: 0 });

    await expect(
      client.invoke(
        { operationId: "GetPortfolioSummary", method: "GET", path: "//evil.example.com/x" },
        {},
        {}
      )
    ).rejects.toThrow(/foreign origin/);
    expect(transport.calls).toHaveLength(0);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot segments and encoded separators in path parameters", () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const client = new MigrationHubStrategyClient({ fetch: transport.fetch, maxRetries: 0 });

    expect(() => client.getAssessment({ id: "../../admin" })).toThrow(/path traversal/);
    expect(() => client.getServerStrategies({ serverId: "..\\..\\admin" })).toThrow(
      /path traversal/
    );
    expect(transport.calls).toHaveLength(0);
  });

  test("percent-encoded traversal stays inside its own segment", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const client = new MigrationHubStrategyClient({ fetch: transport.fetch, maxRetries: 0 });

    await client.getServerDetails({ serverId: "..%2f..%2fadmin" });

    const call = callAt(transport.calls, 0);
    expect(call.url.startsWith(`${BASE}/get-server-details/`)).toBe(true);
    expect(call.url.includes("/../")).toBe(false);
    expect(call.url).toBe(`${BASE}/get-server-details/..%252f..%252fadmin`);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__, constructor and prototype keys from JSON bodies", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const client = new MigrationHubStrategyClient({ fetch: transport.fetch, maxRetries: 0 });
    const hostile = JSON.parse(
      '{"S3Bucket":"bucket","name":"import-1","s3key":"k","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as Record<string, unknown>;

    await client.startImportFileTask(hostile as unknown as StartImportFileTaskRequest);

    const sent = bodyOf(callAt(transport.calls, 0));
    expect(Object.keys(sent)).not.toContain("__proto__");
    expect(Object.keys(sent)).not.toContain("constructor");
    expect(sent.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sent.name).toBe("import-1");
  });

  test("sanitizeRecord returns a clean copy with no polluted prototype", () => {
    const clean = sanitizeRecord(JSON.parse('{"__proto__":{"polluted":true},"ok":1}'));

    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(clean.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses control characters in headers, query and path values", async () => {
    expect(
      () => new MigrationHubStrategyClient({ headers: { "X-Test": "a\r\nInjected: 1" } })
    ).toThrow(/control characters/);
    expect(() => new MigrationHubStrategyClient({ headers: { "Bad Name": "x" } })).toThrow(
      /unsafe header name/
    );
    expect(() => appendQuery("/p", { nextToken: "a\r\nInjected: 1" })).toThrow(/control characters/);

    const transport = mockTransport(() => ({ body: "{}" }));
    const client = new MigrationHubStrategyClient({ fetch: transport.fetch, maxRetries: 0 });

    expect(() => client.getAssessment({ id: "asm-1\r\nX-Injected: 1" })).toThrow(
      /control characters/
    );
    await expect(
      client.getPortfolioSummary({ headers: { "X-Test": "ok\r\nX-Injected: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(transport.calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested MCP input", () => {
  test("bounds payload size, nesting depth and prototype-mutating keys", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const client = new MigrationHubStrategyClient({ fetch: transport.fetch, maxRetries: 0 });

    await expect(callTool("GetAssessment", { id: "a".repeat(70_000) }, client)).rejects.toThrow(
      /oversized/
    );
    await expect(callTool("GetAssessment", { id: "a".repeat(5_000) }, client)).rejects.toThrow();

    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    await expect(
      callTool("PutPortfolioPreferences", nested as Record<string, unknown>, client)
    ).rejects.toThrow(/deeply nested/);

    const polluted = JSON.parse('{"__proto__":{"applicationMode":"ALL"}}') as Record<string, unknown>;
    await expect(callTool("PutPortfolioPreferences", polluted, client)).rejects.toThrow(
      /prototype/
    );
    expect(transport.calls).toHaveLength(0);
  });

  test("pathological strings are rejected by anchored schemas in linear time", () => {
    const schema = findTool("GetApplicationComponentDetails")?.inputSchema;
    expect(schema).toBeDefined();

    const started = performance.now();
    const result = schema?.safeParse({ applicationComponentId: `${"a-".repeat(60)}!` });
    const elapsed = performance.now() - started;

    expect(result?.success).toBe(false);
    expect(elapsed).toBeLessThan(500);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("refuses CRLF-bearing tokens without echoing the token", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    const token = "secret-token\r\nX-Injected: 1";
    const authed = withSingleFlightToken(transport.fetch, () => Promise.resolve(token));

    let caught: unknown;
    try {
      await authed(`${BASE}/get-portfolio-summary`);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const message = (caught as Error).message;
    expect(message).toMatch(/unsafe access token/);
    expect(message.includes("secret-token")).toBe(false);
    expect(message.includes("X-Injected")).toBe(false);
    expect(transport.calls).toHaveLength(0);
  });

  test("API errors never expose the authorization token", async () => {
    const transport = mockTransport(() => ({
      status: 403,
      body: JSON.stringify({ __type: "AccessDeniedException" }),
    }));
    const client = new MigrationHubStrategyClient({
      fetch: transport.fetch,
      headers: { authorization: "Bearer super-secret-token" },
      maxRetries: 0,
    });

    let caught: unknown;
    try {
      await client.getPortfolioSummary();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MigrationHubStrategyApiError);
    expect((caught as Error).message.includes("super-secret-token")).toBe(false);
  });

  test("concurrent requests share one refresh and never cross tokens", async () => {
    const transport = mockTransport(() => ({ body: "{}" }));
    let refreshes = 0;
    const authed = withSingleFlightToken(transport.fetch, async () => {
      refreshes += 1;
      const issued = refreshes;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5);
      });
      return `token-${issued}`;
    });
    const client = new MigrationHubStrategyClient({ fetch: authed, maxRetries: 0 });

    await Promise.all([
      client.getPortfolioSummary(),
      client.getPortfolioPreferences(),
      client.getLatestAssessmentId(),
    ]);

    expect(refreshes).toBe(1);
    const tokens = new Set(transport.calls.map((call) => call.headers.get("authorization")));
    expect(tokens).toEqual(new Set(["Bearer token-1"]));
  });
});
