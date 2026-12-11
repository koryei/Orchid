import { afterAll, describe, expect, test } from "bun:test";
import { AdsenseClient, fillPath } from "../src/index";

const received: { path: string; query: string }[] = [];
const server = Bun.serve({
  port: 0,
  fetch(req: Request): Response {
    const url = new URL(req.url);
    received.push({ path: url.pathname, query: url.search });
    return Response.json({ path: url.pathname, search: url.search });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  server.stop(true);
});

describe("red team", () => {
  test("path parameters cannot escape the template segment", () => {
    expect(fillPath("/accounts/{accountId}", { accountId: "../../admin" })).toBe("/accounts/..%2F..%2Fadmin");
    expect(fillPath("/alerts/{alertId}", { alertId: "..\\..\\windows" })).toBe("/alerts/..%5C..%5Cwindows");
  });

  test("CRLF in a path parameter cannot inject a header", async () => {
    const client = new AdsenseClient({ baseUrl });
    await client.request("GET", "/savedadstyles/{savedAdStyleId}", {
      params: { savedAdStyleId: "1\r\nX-Injected: 1" },
    });
    const last = received[received.length - 1];
    expect(last?.path).toBe("/savedadstyles/1%0D%0AX-Injected%3A%201");
    expect(last?.path.includes("\r")).toBe(false);
    expect(last?.path.includes("\n")).toBe(false);
  });

  test("prototype pollution keys stay plain query parameters", async () => {
    const client = new AdsenseClient({ baseUrl });
    const query: Record<string, string> = { pageToken: "next" };
    Object.defineProperty(query, "__proto__", { value: "polluted", enumerable: true });
    Object.defineProperty(query, "constructor", { value: "ctor", enumerable: true });
    await client.request("GET", "/accounts", { query });
    const last = received[received.length - 1];
    const search = new URLSearchParams(last?.query ?? "");
    expect(search.get("__proto__")).toBe("polluted");
    expect(search.get("constructor")).toBe("ctor");
    expect(search.get("pageToken")).toBe("next");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("ssrf style absolute urls are rejected as path templates", () => {
    expect(() => fillPath("/accounts/{accountId}", {})).toThrow("Missing path parameter: accountId");
    const client = new AdsenseClient({ baseUrl });
    const url = new URL(client.url("GET", "/accounts/{accountId}", { params: { accountId: "http://evil.test" } }));
    expect(url.host).toBe(`127.0.0.1:${server.port}`);
    expect(url.pathname).toBe("/accounts/http%3A%2F%2Fevil.test");
  });

  test("header overrides cannot smuggle duplicate Authorization values", () => {
    const client = new AdsenseClient({ baseUrl, accessToken: "t1", headers: { Authorization: "Bearer t2" } });
    const url = client.url("GET", "/accounts");
    expect(url.startsWith(baseUrl)).toBe(true);
    expect(client.headers.Authorization).toBe("Bearer t2");
  });

  test("reDoS shaped parameters are handled in linear time", () => {
    const hostile = "a".repeat(20000) + "!";
    const startedAt = performance.now();
    const filled = fillPath("/accounts/{accountId}", { accountId: hostile });
    const elapsedMs = performance.now() - startedAt;
    expect(filled.length).toBeGreaterThan(20000);
    expect(elapsedMs).toBeLessThan(500);
  });
});
