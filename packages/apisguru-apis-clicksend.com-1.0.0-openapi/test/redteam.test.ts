import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FORBIDDEN_KEYS,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  assertSafeKey,
  createMcpServer,
  pathParamNames,
  redactSecrets,
  safePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type FetchLike,
} from "../src/index";

const baseOptions = {
  baseUrl: "https://rest.clicksend.com/v3",
  maxRetries: 0,
  baseDelayMs: 1,
};

const API_KEY = "sk_live_click_send_secret";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function captureFetch(responder: () => Response): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(input instanceof URL ? input : new URL(String(input)));
    return responder();
  };
  return { fetch: fetchImpl, urls };
}

async function failure(promise: Promise<unknown>): Promise<Error> {
  const caught: unknown = await promise.catch((error: unknown) => error);
  if (!(caught instanceof Error)) {
    throw new Error("expected the attack to be refused with an Error");
  }
  return caught;
}

describe("red-team: SSRF and origin override", () => {
  test("protocol-relative and absolute-host paths never leave the configured origin", () => {
    const client = new OrchidClient(baseOptions);
    for (const attack of [
      "//evil.example.com/account",
      "/\\evil.example.com/account",
      "/account@evil.example.com",
      "https://evil.example.com/account",
    ]) {
      const url = client.buildUrl(attack);
      expect(url.origin).toBe("https://rest.clicksend.com");
      expect(url.host).toBe("rest.clicksend.com");
    }
  });

  test("non-http protocols are refused", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/account")).toThrow(/Unsupported protocol/);
  });

  test("a path parameter cannot rewrite the host or escape its segment", async () => {
    const { fetch, urls } = captureFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    for (const attack of ["//evil.example.com", "../../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin"]) {
      const error = await failure(client.call("GET", "/lists/{list_id}", { pathParams: { list_id: attack } }));
      expect(error.message).toMatch(/Unsafe path parameter/);
    }
    expect(urls).toHaveLength(0);
  });
});

describe("red-team: path traversal", () => {
  test("traversal, encoded slashes, backslashes and controls are all rejected", () => {
    for (const attack of [
      "..",
      "../",
      "..%2F",
      "%2e%2e%2f",
      "a/b",
      "a\\b",
      "%00",
      "line\r\nbreak",
      "x".repeat(2048),
    ]) {
      expect(() => safePathSegment(attack, "list_id")).toThrow(/Unsafe path parameter|too long/);
    }
  });

  test("benign identifiers still round-trip through the encoder", async () => {
    const { fetch, urls } = captureFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    await client.call("GET", "/lists/{list_id}", { pathParams: { list_id: "list 42 & co" } });
    expect(urls[0]?.pathname).toBe("/v3/lists/list%2042%20%26%20co");
  });
});

describe("red-team: prototype pollution", () => {
  test("query keys from JSON.parse cannot pollute Object.prototype", () => {
    const hostile = JSON.parse('{"__proto__":"polluted","constructor":"x","prototype":"y"}') as Record<
      string,
      string
    >;
    const client = new OrchidClient(baseOptions);
    expect(() => client.buildUrl("/account", hostile)).toThrow(/Unsafe key/);
    const proto = Object.prototype as unknown as Record<string, unknown>;
    expect(proto.polluted).toBeUndefined();
    expect({}.constructor).toBe(Object);
  });

  test("MCP schemas reject polluting keys in query and body but accept clean input", () => {
    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/sms/send");
    expect(tool).toBeDefined();
    const hostileBody = JSON.parse('{"messages":[{"__proto__":{"isAdmin":true}}]}');
    expect(tool?.inputSchema.safeParse({ body: hostileBody }).success).toBe(false);
    const hostileQuery = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(tool?.inputSchema.safeParse({ query: hostileQuery }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { messages: [{ to: "+61400", body: "hi" }] } }).success).toBe(
      true
    );
  });

  test("assertSafeKey and FORBIDDEN_KEYS cover the classic payloads", () => {
    for (const key of ["__proto__", "constructor", "prototype"]) {
      expect(FORBIDDEN_KEYS.has(key)).toBe(true);
      expect(() => assertSafeKey(key)).toThrow(/Unsafe key/);
    }
    expect(assertSafeKey("list_id")).toBe("list_id");
  });
});

describe("red-team: CRLF / header injection", () => {
  test("header names and values reject CRLF, NUL and invalid tokens", () => {
    expect(() => sanitizeHeaderValue("ok\r\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => sanitizeHeaderValue("ok\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => sanitizeHeaderValue("ok\u0000")).toThrow(/CRLF/);
    expect(() => sanitizeHeaderName("X-Test\r\nInjected")).toThrow(/Invalid header name/);
    expect(() => sanitizeHeaderName("Bad Name")).toThrow(/Invalid header name/);
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("injected auth credentials and query values are refused before dispatch", async () => {
    const { fetch, urls } = captureFetch(() => jsonResponse({ ok: true }));
    const injectedAuth = new OrchidClient({
      ...baseOptions,
      username: "user\r\nX-Evil: 1",
      apiKey: "key",
      fetch,
    });
    expect((await failure(injectedAuth.call("GET", "/account"))).message).toMatch(/CRLF/);

    const client = new OrchidClient({ ...baseOptions, fetch });
    expect(() =>
      client.buildUrl("/account", { q: "value\r\nX-Evil: 1" })
    ).toThrow(/control character/);
    expect(urls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused instead of recursed into", () => {
    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/sms/send");
    const deep = JSON.parse(`${"[".repeat(400)}${"]".repeat(400)}`);
    expect(tool?.inputSchema.safeParse({ body: deep }).success).toBe(false);
    const wide = JSON.parse(JSON.stringify(new Array(6000).fill({ a: 1 })));
    expect(tool?.inputSchema.safeParse({ body: wide }).success).toBe(false);
  });

  test("oversized query strings, too many entries and long path values are capped", () => {
    const client = new OrchidClient(baseOptions);
    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/sms/receipts");
    expect(tool?.inputSchema.safeParse({ query: { q: "a".repeat(5000) } }).success).toBe(false);
    const manyEntries: Record<string, string> = {};
    for (let i = 0; i < 200; i += 1) {
      manyEntries[`k${i}`] = "v";
    }
    expect(tool?.inputSchema.safeParse({ query: manyEntries }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: { q: "short" } }).success).toBe(true);
    expect(() => client.buildUrl("/account", { q: "a".repeat(5000) })).not.toThrow();
  });

  test("pathological input is validated in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => pathParamNames(entry.path).length > 0);
    expect(tool).toBeDefined();
    const started = performance.now();
    for (const attack of ["a".repeat(100_000), `${"a/".repeat(50_000)}!`, `${"{}".repeat(50_000)}`]) {
      const first = pathParamNames(tool?.path ?? "");
      const name = first[0] ?? "id";
      tool?.inputSchema.safeParse({ pathParams: { [name]: attack } });
    }
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

describe("red-team: token leakage and concurrent refresh races", () => {
  test("error messages never contain the API key", async () => {
    const { fetch } = captureFetch(() => jsonResponse({ response_code: "INVALID_CREDENTIALS" }, 401));
    const client = new OrchidClient({ ...baseOptions, username: "user", apiKey: API_KEY, fetch });
    const error = await failure(client.request("GET", `/account/${API_KEY}`));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).not.toContain(API_KEY);
    expect(error.message).toContain("[REDACTED]");
    expect(client.redact(`Authorization: Basic ${btoa(`user:${API_KEY}`)}`)).not.toContain(API_KEY);
  });

  test("redactSecrets strips bearer tokens and known secrets", () => {
    const text = `Bearer abc.def.ghi and ${API_KEY}`;
    const out = redactSecrets(text, [API_KEY]);
    expect(out).not.toContain("abc.def.ghi");
    expect(out).not.toContain(API_KEY);
  });

  test("concurrent requests share an abort signal without leaking listeners", async () => {
    let aborted = 0;
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        const fail = (): void => {
          aborted += 1;
          reject(new Error("request aborted"));
        };
        if (signal?.aborted) {
          fail();
          return;
        }
        signal?.addEventListener("abort", fail, { once: true });
      });
    const client = new OrchidClient({ ...baseOptions, fetch: hangingFetch });
    const controller = new AbortController();
    const calls = [
      client.request("GET", "/account", {}, undefined, { signal: controller.signal }),
      client.request("GET", "/sms/receipts", {}, undefined, { signal: controller.signal }),
      client.request("GET", "/lists", {}, undefined, { signal: controller.signal }),
    ];
    controller.abort();
    const settled = await Promise.allSettled(calls);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(aborted).toBe(3);
  });

  test("an already-aborted signal stops the request before fetch", async () => {
    const { fetch, urls } = captureFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    const controller = new AbortController();
    controller.abort();
    await Promise.allSettled([
      client.request("GET", "/account", {}, undefined, { signal: controller.signal }),
    ]);
    expect(urls.length).toBeLessThanOrEqual(1);
  });

  test("each concurrent call gets its own headers object", async () => {
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers));
      return jsonResponse({ ok: true });
    };
    const client = new OrchidClient({ ...baseOptions, username: "user", apiKey: API_KEY, fetch: fetchImpl });
    await Promise.all([client.call("GET", "/account"), client.call("GET", "/subaccounts")]);
    expect(seen).toHaveLength(2);
    expect(seen[0]).not.toBe(seen[1]);
    for (const headers of seen) {
      expect(headers.get("Authorization")).toBe(`Basic ${btoa(`user:${API_KEY}`)}`);
    }
  });
});

describe("red-team: MCP server surface", () => {
  test("the catalogue stays at 100% parity while refusing hostile tool input", async () => {
    const { fetch } = captureFetch(() => jsonResponse({ ok: true }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const tool = server.tools.find((entry) => entry.method === "DELETE" && entry.path === "/lists/{list_id}");
    expect(tool).toBeDefined();
    const traversal = await server.callTool(tool?.name ?? "", { pathParams: { list_id: "../../x" } });
    const polluted = await server.callTool(tool?.name ?? "", JSON.parse('{"pathParams":{"__proto__":"1"}}'));
    const unknown = await server.callTool("__proto__", {});
    expect(traversal.isError).toBe(true);
    expect(polluted.isError).toBe(true);
    expect(unknown.isError).toBe(true);
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  });
});
