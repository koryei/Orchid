import { describe, expect, test } from "bun:test";
import {
  ProxyClient,
  assertSafeBaseUrl,
  assertSafeHeaders,
  assertSafePath,
  assertSafePathValue,
  assertSafePayload,
  createClient,
  fillPath,
} from "../src/client";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://proxy.twilio.com";
const SERVICE_SID = "KS00000000000000000000000000000000";

describe("redteam: SSRF and origin override", () => {
  test("refuses an absolute request path that would retarget the origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example/v1/Services")).toThrow(/absolute request path/);
    expect(() => client.buildUrl("https://evil.example/v1/Services")).toThrow(/absolute request path/);
    expect(client.buildUrl("/v1/Services")).toBe(`${BASE}/v1/Services`);
  });

  test("refuses a base URL with embedded credentials or a non-http scheme", () => {
    expect(() => createClient({ baseUrl: "https://user:pass@evil.example" })).toThrow(
      /embedded credentials/
    );
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow(/protocol/);
    expect(() => assertSafeBaseUrl("not a url")).toThrow(/invalid base URL/);
    expect(assertSafeBaseUrl("https://proxy.twilio.com")).toBe("https://proxy.twilio.com");
  });

  test("keeps the request on the configured origin when a path tries to escape", () => {
    const client = createClient();
    const url = new URL(client.buildUrl("/v1/Services/KS1/Sessions/KC1"));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1/Services/KS1/Sessions/KC1");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments in path parameters", () => {
    for (const hostile of ["../admin", "..\\admin", "a/../../b", "%2e%2e/admin"]) {
      expect(() => assertSafePathValue("Sid", hostile)).toThrow(/unsafe path parameter/);
      expect(() => fillPath("/v1/Services/{Sid}", { Sid: hostile })).toThrow(/unsafe path parameter/);
    }
  });

  test("rejects encoded slashes and dots inside an assembled path", () => {
    expect(() => assertSafePath("/v1/Services/%2e%2e/Admin")).toThrow(/path traversal/);
    expect(() => assertSafePath("/v1/Services/../Admin")).toThrow(/path traversal/);
    expect(assertSafePath("/v1/Services/KS1/Sessions/KC1")).toBe("/v1/Services/KS1/Sessions/KC1");
  });

  test("never issues a request for a traversal path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ProxyClient({ fetch });
    await expect(client.call("FetchService", "../../admin")).rejects.toThrow(/unsafe path parameter/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects polluting keys in a parsed payload", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => assertSafePayload(payload)).toThrow(/prototype-polluting key/);
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<string, unknown>;
    expect(() => assertSafePayload(nested)).toThrow(/prototype-polluting key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluting keys in query and form arguments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ProxyClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.call("CreateService", hostile)).rejects.toThrow(/prototype-polluting key/);
    await expect(client.call("ListService", hostile)).rejects.toThrow(/prototype-polluting key/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects header values containing CRLF", () => {
    expect(() => assertSafeHeaders({ "X-Trace": "ok\r\nX-Injected: 1" })).toThrow(/control characters/);
    expect(() => assertSafeHeaders({ "X-Trace": "ok\nSet-Cookie: a=b" })).toThrow(/control characters/);
    expect(() => assertSafeHeaders({ "Bad Name": "v" })).toThrow(/invalid header name/);
    expect(() => assertSafeHeaders({ "X-Ok": "value" })).not.toThrow();
  });

  test("rejects injected headers before the transport is touched", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ProxyClient({ fetch });
    await expect(
      client.call("FetchService", SERVICE_SID, {
        headers: { "X-Trace": "a\r\nAuthorization: Basic attacker" },
      })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF smuggled through a path parameter", () => {
    expect(() => fillPath("/v1/Services/{Sid}", { Sid: "KS1\r\nHost: evil" })).toThrow(
      /control characters/
    );
  });
});
