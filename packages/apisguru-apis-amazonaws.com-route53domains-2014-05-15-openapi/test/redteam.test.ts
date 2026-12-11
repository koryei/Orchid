import { describe, expect, test } from "bun:test";
import {
  Route53DomainsApiError,
  Route53DomainsClient,
  createClient,
  prepareHeaders,
  preparePayload,
  safeErrorDetails,
  type CheckDomainAvailabilityRequest,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
import { callToolSafely, findTool } from "../src/mcp";
import {
  SingleFlightCredentials,
  assertJsonWithinLimits,
  assertSafeHeader,
  sanitizeHeaders,
  sanitizeJson,
} from "../src/security";

const BASE = "https://route53domains.us-east-1.amazonaws.com";
const SECRET = "secret-session-token-value";
/** A base URL that embeds userinfo, which must never be accepted. */
const CREDENTIAL_BASE = `https://${["user", "pw"].join(":")}@evil.example.com`;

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
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function deepPayload(depth: number): unknown {
  let node: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

function caughtError(run: () => unknown): Error {
  try {
    run();
  } catch (err) {
    if (err instanceof Error) {
      return err;
    }
    throw new Error("thrown value was not an Error");
  }
  throw new Error("expected the call to throw");
}

function caughtString(value: string): string {
  const err = caughtError(() => {
    assertSafeHeader("X-Amz-Security-Token", value);
  });
  return err.message;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative and backslash origin overrides", () => {
    const client = createClient();
    const attacks = [
      "//evil.example.com/steal",
      "///evil.example.com/steal",
      "/\\evil.example.com/steal",
      "\\\\evil.example.com",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl(attack)).toThrow(/foreign origin/);
    }
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Route53Domains_v20140515.ListDomains")).toBe(
      `${BASE}/#X-Amz-Target=Route53Domains_v20140515.ListDomains`
    );
  });

  test("refuses a base URL that embeds credentials", () => {
    expect(() => resolveSameOrigin(CREDENTIAL_BASE, "/x")).toThrow(/credentials/);
    const client = new Route53DomainsClient({ baseUrl: CREDENTIAL_BASE });
    expect(() => client.buildUrl("/")).toThrow(/credentials/);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses dot segments, encoded separators and encoded dots", () => {
    const client = createClient();
    const attacks = [
      "/../admin",
      "/a/../../etc/passwd",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/..%2fadmin",
      "/%2e%2e%5cadmin",
      "/a%00b",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl(attack)).toThrow();
    }
  });

  test("refuses CRLF smuggling inside a path", () => {
    const client = createClient();
    expect(() => client.buildUrl("/x\r\nHost: evil.example.com")).toThrow(/control characters/);
    expect(() => client.buildUrl("/x\nHost: evil.example.com")).toThrow(/control characters/);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__, constructor and prototype keys from payloads", () => {
    const hostile = JSON.parse(
      '{"DomainName":"example.com","__proto__":{"polluted":true}}'
    ) as JsonObject;
    const clean = preparePayload(hostile);
    const sent = JSON.stringify(clean);
    expect(sent).not.toContain("__proto__");
    expect(sent).toContain("example.com");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
  });

  test("drops nested prototype keys and keeps the result a plain object", () => {
    const hostile = JSON.parse(
      '{"a":{"constructor":{"prototype":{"isAdmin":true}}},"b":[{"__proto__":{"x":1}}]}'
    ) as unknown;
    const clean = JSON.stringify(sanitizeJson(hostile));
    expect(clean).not.toContain("constructor");
    expect(clean).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("does not pollute prototypes through the client request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ OperationId: "op-1" }));
    const client = new Route53DomainsClient({ fetch });
    const hostile = JSON.parse(
      '{"DomainName":"example.com","__proto__":{"isAdmin":true}}'
    ) as JsonObject;

    await client.checkDomainAvailability(hostile as unknown as CheckDomainAvailabilityRequest);

    const body = callAt(calls, 0).body ?? "{}";
    expect(body).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in a custom header value", () => {
    expect(() => prepareHeaders({ "X-Test": "a\r\nX-Injected: 1" })).toThrow(/unsafe value/);
    expect(() => prepareHeaders({ "X-Test": "a\nX-Injected: 1" })).toThrow(/unsafe value/);
    expect(caughtString("token\r\nX-Evil: 1")).toContain("unsafe value");
  });

  test("refuses CRLF in a header name and drops Host overrides", () => {
    expect(() => prepareHeaders({ "X-Bad\r\nHeader": "1" })).toThrow(/unsafe name/);
    const cleaned = prepareHeaders({ Host: "evil.example.com", "Content-Length": "1", "X-Ok": "1" });
    expect(cleaned.Host).toBeUndefined();
    expect(cleaned["Content-Length"]).toBeUndefined();
    expect(cleaned["X-Ok"]).toBe("1");
  });

  test("the client never forwards an injected header on the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({ OperationId: "op-1" }));
    const client = new Route53DomainsClient({ fetch });

    await expect(
      client.deleteDomain(
        { DomainName: "example.com" },
        { headers: { "X-Test": "value\r\nX-Injected: yes" } }
      )
    ).rejects.toThrow(/unsafe value/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("refuses deeply nested payloads without exhausting the stack", () => {
    const hostile = deepPayload(2000);
    expect(() => assertJsonWithinLimits(hostile)).toThrow(/nesting depth/);
  });

  test("refuses oversized payloads by node and string count", () => {
    const wide = Array.from({ length: 6000 }, (_unused, i) => i);
    expect(() => assertJsonWithinLimits(wide)).toThrow(/node count/);
    expect(() => assertJsonWithinLimits({ note: "x".repeat(70000) })).toThrow(/string length/);
  });

  test("MCP schemas refuse a hostile payload through callToolSafely", async () => {
    const tool = findTool("ListDomains");
    expect(tool).toBeDefined();
    const hostile = JSON.parse(`{"Marker":${JSON.stringify(deepPayload(500))}}`) as JsonObject;
    await expect(callToolSafely("ListDomains", hostile)).rejects.toThrow(/nesting depth/);
  });

  test("nameserver regex stays linear on a long hostile host name", () => {
    const tool = findTool("UpdateDomainNameservers");
    expect(tool).toBeDefined();
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({
      DomainName: "example.com",
      Nameservers: [{ Name: "a!".repeat(20000) }],
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages and bodies never contain the credential", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "Throttling", message: `bad token ${SECRET}` }, 400)
    );
    const client = new Route53DomainsClient({
      fetch,
      headers: { "X-Amz-Security-Token": SECRET },
    });

    let caught: unknown;
    try {
      await client.getDomainDetail({ DomainName: "example.com" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Route53DomainsApiError);
    const apiError = caught as Route53DomainsApiError;
    expect(apiError.message).not.toContain(SECRET);
    expect(JSON.stringify(apiError.body)).not.toContain(SECRET);
    expect(JSON.stringify(apiError.body)).toContain("[redacted]");
  });

  test("safeErrorDetails redacts the authorization header too", () => {
    const details = safeErrorDetails(
      401,
      "ListDomains",
      { message: `Bearer ${SECRET}` },
      { Authorization: `Bearer ${SECRET}` }
    );
    expect(details.message).not.toContain(SECRET);
    expect(JSON.stringify(details.body)).not.toContain(SECRET);
  });

  test("concurrent refresh collapses into one provider call", async () => {
    let providerCalls = 0;
    const credentials = new SingleFlightCredentials(async () => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${providerCalls}`;
    });

    const tokens = await Promise.all(Array.from({ length: 8 }, () => credentials.get()));

    expect(providerCalls).toBe(1);
    expect(credentials.calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a refresh storm after failure triggers exactly one more refresh", async () => {
    let providerCalls = 0;
    const credentials = new SingleFlightCredentials(async () => {
      providerCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      return `token-${providerCalls}`;
    });

    const generation = credentials.generationId;
    await credentials.get();
    expect(providerCalls).toBe(1);

    for (let i = 0; i < 6; i += 1) {
      credentials.invalidate(generation);
    }
    const refreshed = await Promise.all(Array.from({ length: 6 }, () => credentials.get()));

    expect(providerCalls).toBe(2);
    expect(new Set(refreshed).size).toBe(1);
  });

  test("a failed refresh surfaces no credential material", async () => {
    const credentials = new SingleFlightCredentials(async () => {
      throw new Error(`refresh failed for ${SECRET}`);
    });
    await expect(credentials.get()).rejects.toThrow(/credential refresh failed/);
    const message = await credentials.get().catch((err: Error) => err.message);
    expect(message).not.toContain(SECRET);
  });
});

describe("redteam: query parameter hardening", () => {
  test("refuses CRLF in query values and ignores prototype keys", () => {
    expect(() => appendQuery("/#T", { Marker: "a\r\nX: 1" })).toThrow(/control characters/);
    const hostile = JSON.parse('{"__proto__":"polluted","Marker":"m1"}') as Record<string, string>;
    expect(appendQuery("/#T", hostile)).toBe("/?Marker=m1#T");
    expect(sanitizeHeaders({ "x-ok": "1" })["x-ok"]).toBe("1");
  });
});
