import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type JsonObject, type QueryParams } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { json, mockFetch } from "./helpers";

const PATHS = { companyId: "c1", connectionId: "cn1", billId: "b1" } as const;

describe("hostile red-team vectors", () => {
  test("SSRF: absolute and scheme-relative path values are refused", () => {
    const client = new OrchidClient();
    for (const attack of [
      "https://attacker.test/steal",
      "//attacker.test/steal",
      "file:///etc/passwd",
    ]) {
      expect(() =>
        client.buildUrl("/companies/{companyId}/data/bills", { companyId: attack })
      ).toThrow("Unsafe path parameter: companyId");
    }
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@api.codat.io" })).toThrow(
      "must not contain credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://api.codat.io" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("path traversal: dot segments, encoded dots and encoded slashes are refused", () => {
    const client = new OrchidClient();
    const attacks = ["../admin", "..", "a/../b", "%2e%2e/admin", "a%2Fb", "a%5Cb", "a%00b"];
    for (const attack of attacks) {
      expect(() =>
        client.buildUrl("/companies/{companyId}/data/bills", { companyId: attack })
      ).toThrow("Unsafe path parameter: companyId");
    }
    const safe = client.buildUrl("/companies/{companyId}/data/bills", { companyId: "inv/2024" });
    expect(safe.pathname).toBe("/companies/inv%2F2024/data/bills");
  });

  test("CRLF and header override injection are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const crlf = new OrchidClient({
      fetch,
      headers: JSON.parse('{"X-Evil":"a\\r\\nInjected: 1"}') as unknown as Record<string, string>,
    });
    await expect(crlf.ops.list_bills.call({ path: { companyId: "c1" } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const hostOverride = new OrchidClient({ fetch, headers: { Host: "attacker.test" } });
    await expect(hostOverride.ops.list_bills.call({ path: { companyId: "c1" } })).rejects.toThrow(
      "Forbidden header: Host"
    );
    const badName = new OrchidClient({ fetch, headers: { "X-Bad Name": "1" } });
    await expect(badName.ops.list_bills.call({ path: { companyId: "c1" } })).rejects.toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });

  test("CRLF in auth material is rejected before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const injected = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(injected.ops.list_bills.call({ path: { companyId: "c1" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("prototype pollution keys never reach the wire body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse(
      '{"amount":10,"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as unknown as JsonObject;
    await client.ops.create_bill.call({ path: { companyId: "c1", connectionId: "cn1" }, body });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["amount", "nested"]);
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(JSON.stringify(sent).includes("polluted")).toBe(false);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("prototype pollution keys in the query string are refused", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as unknown as QueryParams;
    expect(() =>
      client.buildUrl("/companies/{companyId}/data/bills", { companyId: "c1" }, query)
    ).toThrow("Forbidden query parameter: __proto__");
    expect(() =>
      client.buildUrl("/companies/{companyId}/data/bills", { companyId: "c1" }, {
        orderBy: "a\r\nX-Evil: 1",
      })
    ).toThrow("Invalid control character in query parameter: orderBy");
  });

  test("oversized and deeply nested MCP inputs are refused", async () => {
    const server = createMcpServer(new OrchidClient());
    const oversized = await server.callTool("list_bills", {
      path: { companyId: "c1" },
      query: { page: 1, query: "a".repeat(200_000) },
    });
    expect(oversized.isError).toBe(true);
    let deep: Record<string, unknown> = { leaf: true };
    for (let index = 0; index < 500; index += 1) {
      deep = { nested: deep };
    }
    const nested = await server.callTool("create_bill", {
      path: { companyId: "c1", connectionId: "cn1" },
      body: deep,
    });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toBe("Payload nested too deeply");
  });

  test("MCP schemas refuse traversal in path params and upload file names", async () => {
    const server = createMcpServer(new OrchidClient());
    const pathAttack = await server.callTool("list_bills", { path: { companyId: "../../admin" } });
    expect(pathAttack.isError).toBe(true);
    const fileAttack = await server.callTool("upload_bill_attachments", {
      path: PATHS,
      file: { content: "data", fileName: "../../etc/passwd" },
    });
    expect(fileAttack.isError).toBe(true);
    const mimeAttack = await server.callTool("upload_bill_attachments", {
      path: PATHS,
      file: { content: "data", contentType: "text/plain\r\nX-Evil: 1" },
    });
    expect(mimeAttack.isError).toBe(true);
  });

  test("auth tokens never leak into SDK error messages or bodies", async () => {
    const token = "tok_live_0123456789abcdef";
    const { fetch } = mockFetch(
      () => new Response(JSON.stringify({ message: `rejected ${token}` }), { status: 400 })
    );
    const client = new OrchidClient({ fetch, apiKey: token });
    const error = await client.ops.list_bills
      .call({ path: { companyId: "c1" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(token)).toBe(false);
      expect(JSON.stringify(error.body).includes(token)).toBe(false);
    }
    const failing = mockFetch(() => {
      throw new Error(`socket hang up for ${token}`);
    });
    const transport = new OrchidClient({ fetch: failing.fetch, apiKey: token, maxRetries: 0 });
    const transportError = await transport.ops.list_bills
      .call({ path: { companyId: "c1" } })
      .catch((err: unknown) => err);
    expect(transportError instanceof Error).toBe(true);
    if (transportError instanceof Error) {
      expect(transportError.message.includes(token)).toBe(false);
      expect(transportError.message.includes("[redacted]")).toBe(true);
    }
  });

  test("MCP error results never echo the auth token", async () => {
    const token = "tok_live_mcp_0123456789";
    const { fetch } = mockFetch(
      () => new Response(JSON.stringify({ message: `bad key ${token}` }), { status: 401 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: token }));
    const result = await server.callTool("list_bills", { path: { companyId: "c1" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(token)).toBe(false);
  });

  test("concurrent requests keep one token each and retry independently", async () => {
    const seen: string[] = [];
    let calls = 0;
    const { fetch } = mockFetch((_url, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      calls += 1;
      return calls <= 2
        ? json({ message: "expired" }, 429, { "Retry-After": "0" })
        : json({ ok: true });
    });
    const client = new OrchidClient({
      fetch,
      apiKey: "tok_live_race",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const [bills, customers] = await Promise.all([
      client.ops.list_bills.call({ path: { companyId: "c1" } }),
      client.ops.get_customers.call({ path: { companyId: "c1" } }),
    ]);
    expect(bills).toEqual({ ok: true });
    expect(customers).toEqual({ ok: true });
    expect(seen.length).toBeGreaterThanOrEqual(4);
    expect(new Set(seen).size).toBe(1);
    expect(seen.every((header) => header === "Basic tok_live_race")).toBe(true);
  });
});
