import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createClient,
  sanitizeHeaderValue,
  sanitizeJson,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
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
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const ACCOUNT = { id: "/providers/Microsoft.Billing/billingAccounts/1", name: "1" };

describe("red team: SSRF and origin override", () => {
  test("absolute nextLink to a foreign host is refused before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    await expect(
      client.request("GET", "https://attacker.example/collect", {}, undefined)
    ).rejects.toThrow("SSRF blocked");
    await expect(
      client.request("GET", "http://169.254.169.254/metadata/instance", {}, undefined)
    ).rejects.toThrow("SSRF blocked");
    expect(calls).toHaveLength(0);
  });

  test("invokeAll stops when nextLink points at another origin", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [ACCOUNT], nextLink: "https://evil.example/steal?token=1" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.invokeAll("BillingAccounts_List")).rejects.toThrow("SSRF blocked");
    expect(calls).toHaveLength(1);
  });
});

describe("red team: path traversal", () => {
  test("dot segments, encoded dot segments and backslashes are refused", () => {
    const client = createClient();
    const bad = ["..", ".", "../../etc/passwd", "%2e%2e", "a/../b", "a\\..\\b", "..\\windows"];
    for (const value of bad) {
      expect(() =>
        client.interpolate("/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", {
          billingAccountName: value,
        })
      ).toThrow("traversal blocked");
    }
    expect(() =>
      client.interpolate("/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", {
        billingAccountName: "line\u000abreak",
      })
    ).toThrow("control characters");
    expect(() =>
      client.interpolate("/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", {
        billingAccountName: "%zz",
      })
    ).toThrow("malformed encoding");
  });

  test("legitimate values are still encoded and never leave their segment", () => {
    const client = createClient();
    const path = client.interpolate(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/invoices/{invoiceName}",
      { billingAccountName: "12 34", invoiceName: "9/10" }
    );
    expect(path).toBe("/providers/Microsoft.Billing/billingAccounts/12%2034/invoices/9%2F10");
    expect(new URL(`https://management.azure.com${path}`).pathname).toBe(path);
  });

  test("MCP schema rejects traversing path parameters", () => {
    const tool = createMcpTools(new OrchidClient()).find(
      (entry) => entry.operationId === "BillingAccounts_Get"
    );
    if (!tool) {
      throw new Error("BillingAccounts_Get tool missing");
    }
    expect(tool.inputSchema.safeParse({ pathParams: { billingAccountName: "../admin" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ pathParams: { billingAccountName: "a\\b" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ pathParams: { billingAccountName: "ok-1234" } }).success).toBe(true);
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ and constructor keys in a request body are refused", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const polluted = JSON.parse('{"properties":{"__proto__":{"admin":true}}}') as unknown;
    await expect(
      client.invoke("BillingAccounts_Update", { pathParams: { billingAccountName: "1" }, body: polluted })
    ).rejects.toThrow("Unsafe object key rejected");
    const ctor = JSON.parse('{"constructor":{"prototype":{"admin":true}}}') as unknown;
    await expect(
      client.invoke("BillingAccounts_Update", { pathParams: { billingAccountName: "1" }, body: ctor })
    ).rejects.toThrow("Unsafe object key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });

  test("sanitizeJson deep-copies and leaves Object.prototype untouched", () => {
    const source = JSON.parse('{"a":{"b":[1,{"c":true}]}}') as Record<string, unknown>;
    const copy = sanitizeJson(source) as Record<string, unknown>;
    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
    expect(() => sanitizeJson(JSON.parse('{"__proto__":{"polluted":1}}'))).toThrow(
      "Unsafe object key rejected"
    );
    expect(() => sanitizeJson({ bad: BigInt(1) })).toThrow("Unsupported JSON value type");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("query parameter names cannot pollute a prototype", () => {
    const client = createClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.Billing/operations", query)).toThrow(
      "Unsafe query parameter rejected"
    );
  });
});

describe("red team: CRLF and header injection", () => {
  test("custom header names and values with CRLF are refused", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.invoke("Operations_List")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("auth token containing CRLF is refused and query values cannot inject headers", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: "abc\r\nX-Admin: true" });
    await expect(client.invoke("Operations_List")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
    expect(() => createClient().buildUrl("/providers/Microsoft.Billing/operations", { q: "a\r\nb" })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
  });

  test("MCP query schema rejects CRLF values", () => {
    const tool = createMcpTools(new OrchidClient()).find((entry) => entry.operationId === "Operations_List");
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    expect(tool.inputSchema.safeParse({ query: { filter: "a\r\nHost: evil" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { filter: "ok" } }).success).toBe(true);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("deeply nested and oversized bodies are rejected quickly", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    const result = await server.callTool("billing_accounts_update", {
      pathParams: { billingAccountName: "1" },
      body: deep,
    });
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").length).toBeGreaterThan(0);
    expect(Date.now() - started).toBeLessThan(2_000);
    const huge = await server.callTool("billing_accounts_update", {
      pathParams: { billingAccountName: "1" },
      body: { pad: "x".repeat(200_000) },
    });
    expect(huge.isError).toBe(true);
    const wide = await server.callTool("billing_accounts_update", {
      pathParams: { billingAccountName: "1" },
      body: { keys: Object.fromEntries(Array.from({ length: 600 }, (_v, i) => [`k${i}`, i])) },
    });
    expect(wide.isError).toBe(true);
  });

  test("oversized responses are refused instead of buffered", async () => {
    const { fetch } = mockFetch(() => json({ pad: "y".repeat(5_000) }));
    const client = new OrchidClient({ fetch, maxRetries: 0, maxResponseChars: 1_000 });
    await expect(client.invoke("Operations_List")).rejects.toThrow("exceeds the configured size limit");
  });

  test("a long hostile path value is rejected by the MCP schema", () => {
    const tool = createMcpTools(new OrchidClient()).find(
      (entry) => entry.operationId === "BillingAccounts_Get"
    );
    if (!tool) {
      throw new Error("BillingAccounts_Get tool missing");
    }
    expect(
      tool.inputSchema.safeParse({ pathParams: { billingAccountName: "a".repeat(10_000) } }).success
    ).toBe(false);
  });
});

describe("red team: token leakage", () => {
  test("a failing fetch never echoes the access token", async () => {
    const secret = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed for Authorization: Bearer ${secret}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 });
    const error = await client.invoke("Operations_List").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("concurrent requests do not leak a token across clients", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      await Promise.resolve();
      return json(ACCOUNT);
    };
    const alpha = new OrchidClient({ fetch: fetchImpl, accessToken: "token-alpha" });
    const beta = new OrchidClient({ fetch: fetchImpl, accessToken: "token-beta" });
    await Promise.all([alpha.invoke("Operations_List"), beta.invoke("Operations_List"), alpha.invoke("Operations_List")]);
    expect(seen).toEqual(["Bearer token-alpha", "Bearer token-beta", "Bearer token-alpha"]);
    expect(seen.filter((value) => value === "Bearer token-alpha")).toHaveLength(2);
  });

  test("MCP error results do not echo the configured token", async () => {
    const secret = "mcp-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket closed while sending ${secret}`);
    };
    const tool = createMcpTools(new OrchidClient({ fetch: fetchImpl, accessToken: secret, maxRetries: 0 })).find(
      (entry) => entry.operationId === "Operations_List"
    );
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });
});
