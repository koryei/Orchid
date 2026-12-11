import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type TokenProvider } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { SingleFlight, assertBoundedInput, redactSecrets } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const TOKEN = "tok_live_9f8e7d6c5b4a";

describe("redteam: SSRF and origin override", () => {
  test("absolute-URL path parameters cannot redirect the request host", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, baseUrl: "https://api.kompany.com" });
    for (const attack of ["https://evil.test/steal", "//evil.test/steal", "http://169.254.169.254/"]) {
      await expect(client.companyAnnouncement(attack)).rejects.toThrow("Unsafe path parameter");
    }
    expect(calls).toHaveLength(0);
  });

  test("base URL credentials and unsafe templates are rejected", () => {
    const withCreds = new OrchidClient({ baseUrl: "https://user:pass@api.kompany.com" });
    expect(() => withCreds.buildUrl("/api/v1/system/health")).toThrow("Credentials in base URL");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/api/../v1/system/health")).toThrow("Unsafe request path");
    expect(() => client.buildUrl("//evil.test/api")).toThrow("protocol-relative");
  });
});

describe("redteam: path traversal", () => {
  test("../, %2e%2e and encoded-slash payloads are refused before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const attacks = ["../../etc/passwd", "%2e%2e%2f%2e%2e%2fsecret", "..%2F..%2Fadmin", "a/../../b"];
    for (const attack of attacks) {
      await expect(client.companyAnnouncement(attack)).rejects.toThrow("Unsafe path parameter");
    }
    expect(calls).toHaveLength(0);
  });

  test("benign values with dots or slashes are still encoded, not dropped", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.companyAnnouncement("a.b-c/d");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/company/announcement/a.b-c%2Fd");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in query and form records never reaches Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const query = JSON.parse('{"lang":"EN","__proto__":{"polluted":"yes"}}') as Record<
      string,
      string
    >;
    const form = JSON.parse('{"vatNumber":"ATU1","constructor":{"prototype":{"x":1}}}') as Record<
      string,
      string
    >;
    await client.vatBasic("AT", form);
    await client.companyIdSuper("abc", "AT", { lang: "EN" });
    await client.companyIdAnnouncements("abc", query);
    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
    expect(probe.x).toBeUndefined();
    const body = calls[0]?.body ?? "";
    expect(body).toBe("vatNumber=ATU1");
  });

  test("MCP schemas reject prototype-mutating keys and keep the global prototype clean", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vat_basic");
    if (!tool) {
      throw new Error("vat_basic tool missing");
    }
    const attack = JSON.parse('{"country":"AT","form":{"__proto__":{"polluted":"yes"}}}');
    const result = await tool.handler(attack);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in auth, custom and per-call headers is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const injected = new OrchidClient({ fetch, apiKey: `${TOKEN}\r\nX-Evil: 1` });
    await expect(injected.healthCheck()).rejects.toThrow("control character");
    const custom = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(custom.healthCheck()).rejects.toThrow("control character");
    const perCall = new OrchidClient({ fetch });
    await expect(perCall.pepRetrieve("id1", { accept: "a\nX-Evil: 1" })).rejects.toThrow(
      "control character"
    );
    expect(calls).toHaveLength(0);
  });

  test("invalid header names are refused", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, headers: { "Bad Header": "x" } });
    await expect(client.healthCheck()).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("deeply nested input is rejected without overflowing the stack", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      nested = { child: nested };
    }
    expect(() => assertBoundedInput(nested)).toThrow("nesting too deep");
    expect(() => assertBoundedInput({ a: "x".repeat(9000) })).toThrow("string too long");
    const wide: Record<string, number> = {};
    for (let i = 0; i < 500; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertBoundedInput(wide)).toThrow("too many keys");
  });

  test("MCP schema rejects oversized path and form values", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const huge = await server.callTool("vat_basic", { country: "A".repeat(2048) });
    expect(huge.isError).toBe(true);
    const many = await server.callTool("vat_basic", {
      country: "AT",
      form: Object.fromEntries(Array.from({ length: 80 }, (_v, i) => [`f${i}`, i])),
    });
    expect(many.isError).toBe(true);
    const nested = await server.callTool("vat_basic", JSON.parse('{"country":{"a":{"b":1}}}'));
    expect(nested.isError).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the API key or bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad key ${TOKEN}` }, 403));
    const client = new OrchidClient({ fetch, apiKey: TOKEN, maxRetries: 0 });
    const error = await client.healthCheck().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("HTTP 403");
    }
    expect(redactSecrets(`user_key=${TOKEN}`)).not.toContain(TOKEN);
  });

  test("concurrent 401 responses trigger exactly one refresh", async () => {
    let refreshes = 0;
    const provider: TokenProvider = {
      get: () => "stale",
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return TOKEN;
      },
    };
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === `Bearer ${TOKEN}` ? json({ ok: true }) : json({ message: "expired" }, 401);
    });
    const client = new OrchidClient({ fetch, tokenProvider: provider, maxRetries: 0 });
    const results = await Promise.all([
      client.healthCheck(),
      client.systemCountries(),
      client.systemPricelist(),
      client.companyMonitorList(),
    ]);
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(4);
    expect(calls.length).toBe(8);
    expect(calls.some((call) => call.headers.get("Authorization") === `Bearer ${TOKEN}`)).toBe(true);
  });

  test("SingleFlight shares one in-flight promise and resets afterwards", async () => {
    let runs = 0;
    const flight = new SingleFlight(async () => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return runs;
    });
    const [first, second] = await Promise.all([flight.run(), flight.run()]);
    expect(first).toBe(1);
    expect(second).toBe(1);
    expect(runs).toBe(1);
    expect(flight.inFlight).toBe(false);
    expect(await flight.run()).toBe(2);
  });
});
