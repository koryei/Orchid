import { describe, expect, test } from "bun:test";
import { EdrvApiError, EdrvClient, EdrvNetworkError, buildUrl } from "../src/client";
import type { Query } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import { asFetch, delay, jsonResponse, makeClient, mockTransport, settle } from "./support/mock";

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL that smuggles credentials, a query or another scheme", () => {
    expect(() => buildUrl("https://api.edrv.io@evil.example", "/v1/drivers")).toThrow("credentials");
    expect(() => buildUrl("https://user:pass@api.edrv.io", "/v1/drivers")).toThrow("credentials");
    expect(() => buildUrl("https://api.edrv.io/?next=https://evil.example", "/v1/drivers")).toThrow();
    expect(() => buildUrl("https://api.edrv.io/#//evil.example", "/v1/drivers")).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/v1/drivers")).toThrow("Unsupported protocol");
    expect(() => buildUrl("gopher://evil.example", "/v1/drivers")).toThrow("Unsupported protocol");
  });

  test("a path parameter cannot inject a scheme, an authority or a separator", () => {
    const hostile = ["//evil.example", "https://evil.example", "\\\\evil.example", "evil.example/x", "a?b=1", "a#b"];
    for (const id of hostile) {
      expect(() => buildUrl("https://api.edrv.io", "/v1/drivers/{id}", { id })).toThrow("Unsafe path parameter");
    }
    expect(buildUrl("https://api.edrv.io", "/v1/drivers/{id}", { id: "drv-1" })).toBe("https://api.edrv.io/v1/drivers/drv-1");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses traversal in raw, single-encoded and double-encoded forms", () => {
    const hostile = [
      "../admin",
      "..%2fadmin",
      "%2e%2e%2fadmin",
      "%2E%2E%2Fadmin",
      "%252e%252e%252fadmin",
      "..\\admin",
      "a/../../b",
      "%2e%2e",
      "..%5c..%5cetc%5cpasswd",
    ];
    for (const id of hostile) {
      expect(() => buildUrl("https://api.edrv.io", "/v1/drivers/{id}", { id })).toThrow("Unsafe path parameter");
    }
  });

  test("refuses control characters and empty path parameters", () => {
    expect(() => buildUrl("https://api.edrv.io", "/v1/drivers/{id}", { id: "drv\r\n1" })).toThrow("Unsafe path parameter");
    expect(() => buildUrl("https://api.edrv.io", "/v1/drivers/{id}", { id: "" })).toThrow("empty");
  });
});

describe("redteam: prototype pollution", () => {
  test("drops prototype-mutating query keys instead of forwarding them", () => {
    const query = JSON.parse('{"__proto__":"polluted","constructor":"polluted","prototype":"polluted","active":true}') as Query;
    const url = buildUrl("https://api.edrv.io", "/v1/drivers", undefined, query);
    expect(url).toBe("https://api.edrv.io/v1/drivers?active=true");
    const probe: Record<string, unknown> = {};
    expect(probe["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("strips prototype-mutating keys from an MCP JSON body before it is sent", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { ok: true }));
    const client = makeClient(fetch);
    const body = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"firstname":"Ada","lastname":"Lovelace","source":"physical"}'
    );
    await callMcpTool("post_drivers", { body }, client);
    const sent = JSON.parse(String(calls[0]?.body)) as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["firstname", "lastname", "source"]);
    const probe: Record<string, unknown> = {};
    expect(probe["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in custom headers, in the bearer token and in the websocket header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const custom = new EdrvClient({ fetch, token: "t", headers: { "X-Trace": "a\r\nX-Injected: 1" } });
    await expect(custom.getDrivers()).rejects.toThrow("CR or LF");
    const badName = new EdrvClient({ fetch, token: "t", headers: { "X Bad": "1" } });
    await expect(badName.getDrivers()).rejects.toThrow("invalid characters");
    const badToken = new EdrvClient({ fetch, token: "t\r\nX-Injected: 1" });
    await expect(badToken.getDrivers()).rejects.toThrow("CR or LF");
    const ws = makeClient(fetch);
    await expect(ws.getRealtime("jwt\r\nX-Injected: 1")).rejects.toThrow("CR or LF");
    expect(calls).toHaveLength(0);
  });

  test("a hostile token supplier cannot inject headers or send an unauthenticated request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const injected = new EdrvClient({ fetch, maxRetries: 0, getToken: () => "abc\r\nX-Injected: 1" });
    await expect(injected.getDrivers()).rejects.toThrow("CR or LF");
    const failing = new EdrvClient({ fetch, maxRetries: 0, getToken: () => Promise.reject(new Error("refresh denied")) });
    await expect(failing.getVehicles()).rejects.toThrow("refresh denied");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting in MCP schemas", () => {
  test("rejects deeply nested, oversized and over-long arguments quickly", () => {
    const tool = MCP_TOOLS_BY_NAME.get("post_drivers");
    const lookup = MCP_TOOLS_BY_NAME.get("get_driver");
    expect(tool).toBeDefined();
    expect(lookup).toBeDefined();
    const deep = JSON.parse("[".repeat(5000) + "]".repeat(5000)) as unknown;
    const started = performance.now();
    expect(tool?.inputSchema.safeParse({ body: { tokens: deep } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { firstname: "a".repeat(200_000), lastname: "b", source: "physical" } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { firstname: "a".repeat(1000), lastname: "b", source: "physical" } }).success).toBe(true);
    expect(lookup?.inputSchema.safeParse({ id: "a".repeat(1000) }).success).toBe(false);
    expect(lookup?.inputSchema.safeParse({ id: "drv-1", sort_by: "a".repeat(2000) }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test("rejects unknown keys and non-object bodies", () => {
    const tool = MCP_TOOLS_BY_NAME.get("post_tokens");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ body: {}, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: "not-an-object" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { active: true } }).success).toBe(true);
  });
});

describe("redteam: auth token leakage and OAuth refresh races", () => {
  test("never leaks the bearer token into API, network or query error messages", async () => {
    const secret = "sk-live-redteam-secret";
    const { fetch } = mockTransport(() => jsonResponse(401, { message: "expired" }));
    const client = new EdrvClient({ fetch, token: secret, maxRetries: 0 });
    const { error } = await settle(client.getDriver("drv-1"));
    expect(error instanceof EdrvApiError).toBe(true);
    expect((error as Error).message).not.toContain(secret);
    const withQuery = await settle(client.getDrivers({ sort_by: secret }));
    expect(withQuery.error instanceof EdrvApiError).toBe(true);
    expect((withQuery.error as Error).message).not.toContain(secret);
    const offline = new EdrvClient({
      fetch: asFetch(() => Promise.reject(new TypeError("ECONNRESET"))),
      token: secret,
      maxRetries: 0,
    });
    const second = await settle(offline.getVehicles());
    expect(second.error instanceof EdrvNetworkError).toBe(true);
    expect((second.error as Error).message).not.toContain(secret);
  });

  test("concurrent requests share a single slow OAuth refresh", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    let refreshes = 0;
    const client = new EdrvClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await delay(5);
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getDrivers(), client.getTokens(), client.getVehicles()]);
    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
