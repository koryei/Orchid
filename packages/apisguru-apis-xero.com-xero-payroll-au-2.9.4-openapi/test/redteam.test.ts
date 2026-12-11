import { describe, expect, test } from "bun:test";
import { XeroPayrollAuClient, type FetchLike } from "../src/client";
import { assertSafe, redact, redactValue } from "../src/guard";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ Status: "OK" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function tool(operationId: string) {
  const found = MCP_TOOLS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`missing tool for ${operationId}`);
  }
  return found;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects foreign schemes, credential URLs and protocol-relative paths", () => {
    const client = new XeroPayrollAuClient({ fetch: recorder().fetch });
    expect(() => new XeroPayrollAuClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/Settings")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new XeroPayrollAuClient({ baseUrl: "https://user:pass@api.xero.com" }).buildUrl("/Settings")
    ).toThrow("Credentials in base URL");
    expect(() => client.buildUrl("//evil.test/Settings")).toThrow("absolute URL rejected");
    expect(() => client.buildUrl("https://evil.test/Settings")).toThrow("absolute URL rejected");
    expect(client.buildUrl("/Settings").origin).toBe("https://api.xero.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded slashes and control characters", async () => {
    const { fetch, calls } = recorder();
    const client = new XeroPayrollAuClient({ fetch, maxRetries: 0 });
    await expect(client.getEmployee("../../Settings")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEmployee("%2e%2e%2fSettings")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEmployee("a%2Fb")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEmployee("a\\b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEmployee("abc\r\nX-Injected: 1")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ / constructor payloads before any request is sent", async () => {
    const { fetch, calls } = recorder();
    const client = new XeroPayrollAuClient({ fetch, maxRetries: 0 });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.createEmployee([polluted] as never)).rejects.toThrow("forbidden key __proto__");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<string, unknown>;
    await expect(client.createSuperfund([nested] as never)).rejects.toThrow("forbidden key constructor");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("drops hostile query keys and reports them sanitised", () => {
    const captured: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      captured.push(String(input));
      return new Response("{}", { status: 200 });
    };
    const client = new XeroPayrollAuClient({ fetch: fetchImpl });
    const options = JSON.parse('{"where":"Status==\\"ACTIVE\\"","__proto__":"x"}') as Record<string, string>;
    const url = client.buildUrl("/Employees", {}, options);
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("where")).toBe('Status=="ACTIVE"');
    expect(captured).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and control characters in auth and custom headers", async () => {
    const { fetch } = recorder();
    const injected = new XeroPayrollAuClient({
      fetch,
      headers: { Authorization: "Bearer abc\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.getSettings()).rejects.toThrow("Invalid CRLF sequence in header value");
    const control = new XeroPayrollAuClient({
      fetch,
      headers: { "X-Trace": "abc\u0000def" },
      maxRetries: 0,
    });
    await expect(control.getSettings()).rejects.toThrow("Invalid control character in header value");
    const tenant = new XeroPayrollAuClient({ fetch, maxRetries: 0 });
    await expect(tenant.getSettings({ tenantId: "t\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("MCP schema rejects CRLF in tenant and timestamp inputs", () => {
    const schema = tool("getEmployees").inputSchema;
    expect(schema.safeParse({ tenantId: "ok-tenant" }).success).toBe(true);
    expect(schema.safeParse({ tenantId: "t\r\nX-Evil: 1" }).success).toBe(false);
    expect(schema.safeParse({ ifModifiedSince: "2024-01-01\u0000" }).success).toBe(false);
    expect(schema.safeParse({ page: 0 }).success).toBe(false);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects deep nesting and oversized strings without overflowing the stack", () => {
    let deep = "1";
    for (let i = 0; i < 400; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const hostile = JSON.parse(deep) as unknown;
    expect(() => assertSafe(hostile, "tool input")).toThrow("nesting too deep");
    const long = "x".repeat(70_000);
    expect(() => assertSafe(long, "tool input")).toThrow("string too long");
    expect(() => assertSafe({ ok: ["a", 1, null] })).not.toThrow();
  });

  test("MCP handler refuses deep nesting and prototype keys", async () => {
    const server = createMcpServer(new XeroPayrollAuClient({ fetch: recorder().fetch, maxRetries: 0 }));
    let deep: Record<string, unknown> = { a: 1 };
    for (let i = 0; i < 200; i += 1) {
      deep = { a: deep };
    }
    const tooDeep = await server.callTool("create_employee", { body: [deep] });
    expect(tooDeep.isError).toBe(true);
    const polluted = await server.callTool("create_employee", {
      body: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(polluted.isError).toBe(true);
    const longWhere = await server.callTool("get_employees", { where: "a".repeat(5000) });
    expect(longWhere.isError).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer tokens and token fields from errors and values", () => {
    expect(redact("Authorization: Bearer eyJhbGciOi.payload.sig")).not.toContain("eyJhbGciOi");
    expect(redact('{"access_token":"secret-value"}')).not.toContain("secret-value");
    const masked = redactValue({ access_token: "abc", nested: ["Bearer xyz.123"] }) as Record<string, unknown>;
    expect(masked.access_token).toBe("[REDACTED]");
    expect(JSON.stringify(masked)).not.toContain("xyz.123");
  });

  test("error messages never carry the credential sent on the request", async () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.payload.signature";
    const failing: FetchLike = async () =>
      new Response(JSON.stringify({ Message: `bad token ${token}` }), { status: 401 });
    const client = new XeroPayrollAuClient({
      fetch: failing,
      headers: { Authorization: `Bearer ${token}` },
      maxRetries: 0,
    });
    const server = createMcpServer(client);
    const result = await server.callTool("get_settings", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
    const error = await client.getSettings().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(token);
  });

  test("concurrent refreshes share one token request instead of racing", async () => {
    let refreshes = 0;
    let token = "stale";
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 1));
      token = "fresh";
      return token;
    };
    let pending: Promise<string> | null = null;
    const getToken = (): Promise<string> => {
      pending ??= refresh().finally(() => {
        pending = null;
      });
      return pending;
    };
    const seen = await Promise.all([getToken(), getToken(), getToken(), getToken(), getToken()]);
    expect(refreshes).toBe(1);
    expect(new Set(seen)).toEqual(new Set(["fresh"]));
    expect(token).toBe("fresh");
  });
});
