import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createClient,
  type FetchLike,
  type ReportConfigDefinition,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { encodeSegment, redact, sanitizeHeaderName, sanitizeHeaderValue, sanitizeJson } from "../src/security";

const TOKEN = "super-secret-token-value";

const REPORT_BODY: ReportConfigDefinition = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: { granularity: "Daily", grouping: [{ type: "Dimension", name: "ResourceGroup" }] },
};

function recordingFetch(response: () => Response): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return response();
  };
  return { fetch: fetchImpl, urls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("a protocol-relative path cannot retarget the request host", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(
      "Protocol-relative request path is not allowed"
    );
  });

  test("credentials and backslashes in the base or path are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "Base URL must not contain credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com?next=evil" }).buildUrl("/x")).toThrow(
      "Base URL must not contain a query or fragment"
    );
    expect(() => new OrchidClient().buildUrl("/subscriptions/\\evil.example.com")).toThrow(
      "Invalid backslash in request path"
    );
  });

  test("a non-http base protocol is refused", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CostManagement/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot segments and their encoded spellings are refused", () => {
    for (const value of ["..", ".", "%2e%2e", ".%2e", "%2e.", "%2E%2E", "%252e%252e"]) {
      let message = "no error thrown";
      try {
        encodeSegment(value, "subscriptionId");
      } catch (error) {
        message = error instanceof Error ? error.message : "unknown error";
      }
      expect(`${value}: ${message}`).toBe(`${value}: Path traversal is not allowed in path parameter: subscriptionId`);
    }
  });

  test("encoded slashes are percent-encoded again, never collapsed", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(
      `/subscriptions/${encodeSegment("a%2F..%2Fb", "subscriptionId")}/providers/Microsoft.CostManagement/dimensions`
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).not.toContain("/..");
    expect(url.pathname).toContain("a%252F..%252Fb");
  });

  test("control characters in a path parameter are refused", () => {
    expect(() => encodeSegment("sub\r\nHost: evil", "subscriptionId")).toThrow("Invalid character");
    expect(() => encodeSegment("sub\\evil", "subscriptionId")).toThrow("Invalid character");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ keys are dropped when the request body is serialised", async () => {
    const { fetch, urls } = recordingFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const hostile = JSON.parse(
      '{"type":"Usage","timeframe":"MonthToDate","__proto__":{"polluted":true},"dataset":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as unknown as ReportConfigDefinition;
    await client.queryUsageBySubscription({ subscriptionId: "sub", body: hostile });
    expect(urls).toHaveLength(1);
    const serialised = JSON.stringify(sanitizeJson(hostile));
    expect(serialised).not.toContain("__proto__");
    expect(serialised).not.toContain("constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("forbidden keys are removed from nested JSON objects", () => {
    const hostile = JSON.parse('{"a":{"__proto__":{"x":1},"b":[{"prototype":1,"ok":2}]}}');
    expect(sanitizeJson(hostile)).toEqual({ a: { b: [{ ok: 2 }] } });
  });

  test("the MCP server refuses an input carrying a forbidden key", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => json({})).fetch }));
    const hostile = JSON.parse('{"subscriptionId":"sub","__proto__":{"polluted":true}}');
    const result = await server.callTool("dimensions_list_by_subscription", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values reject injection attempts", () => {
    expect(() => sanitizeHeaderName("X-Evil\r\nHost: evil")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
  });

  test("an injected access token never reaches fetch", async () => {
    const { fetch, urls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ accessToken: `${TOKEN}\r\nX-Injected: 1`, fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });

  test("custom headers are sanitised before use", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = new OrchidClient({ headers: { "X-Trace": "a\r\nX-Injected: 1" }, fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: ReDoS and denial of service in MCP schemas", () => {
  test("oversized strings are refused", () => {
    const tool = createMcpTools(new OrchidClient())[0];
    if (!tool) throw new Error("missing tool");
    const huge = "a".repeat(100_000);
    expect(tool.inputSchema.safeParse({ filter: huge }).success).toBe(false);
  });

  test("deeply nested payloads are refused before validation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(() => json({})).fetch }));
    let nested: Record<string, unknown> = { x: 1 };
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { next: nested };
    }
    const result = await server.callTool("operations_list", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth");
  });

  test("deeply nested report filters are refused", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "query_usage_by_subscription");
    if (!tool) throw new Error("missing tool");
    let filter: Record<string, unknown> = { dimension: { name: "n", operator: "In", values: ["v"] } };
    for (let depth = 0; depth < 40; depth += 1) {
      filter = { not: filter };
    }
    const result = tool.inputSchema.safeParse({ subscriptionId: "s", body: { ...REPORT_BODY, dataset: { filter } } });
    expect(result.success).toBe(false);
  });

  test("oversized array payloads are refused", () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "query_usage_by_subscription");
    if (!tool) throw new Error("missing tool");
    const values = Array.from({ length: 5_000 }, (_, index) => `v${index}`);
    const body = {
      ...REPORT_BODY,
      dataset: { filter: { dimension: { name: "n", operator: "In", values } } },
    };
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", body }).success).toBe(false);
  });
});

describe("redteam: token leakage and auth refresh races", () => {
  test("the access token is redacted from network error messages", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ accessToken: TOKEN, fetch: fetchImpl, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[REDACTED]");
  });

  test("redact strips newlines and every known secret", () => {
    const output = redact(`failed\r\nAuthorization: Bearer ${TOKEN}`, [TOKEN]);
    expect(output).not.toContain(TOKEN);
    expect(output).not.toContain("\n");
    expect(output).toContain("[REDACTED]");
  });

  test("the MCP error envelope never echoes the token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${TOKEN}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }), [TOKEN]);
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("concurrent calls share one client without leaking or corrupting the token", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      await Promise.resolve();
      seen.push(new Headers(init?.headers).get("Authorization"));
      return json({ value: [] });
    };
    const client = new OrchidClient({ accessToken: TOKEN, fetch: fetchImpl, maxRetries: 0 });
    await Promise.all([
      client.operationsList(),
      client.dimensionsListBySubscription({ subscriptionId: "a" }),
      client.queryUsageBySubscription({ subscriptionId: "b", body: REPORT_BODY }),
    ]);
    expect(seen).toHaveLength(3);
    expect(seen.every((value) => value === `Bearer ${TOKEN}`)).toBe(true);
  });
});
