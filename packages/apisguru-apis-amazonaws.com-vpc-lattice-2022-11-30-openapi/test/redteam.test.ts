import { describe, expect, test } from "bun:test";
import {
  MAX_JSON_DEPTH,
  VpcLatticeApiError,
  VpcLatticeClient,
  assertSafeHeader,
  assertSafeJsonInput,
  assertSafePathValue,
  createClient,
  fillPath,
  inspectJsonInput,
  isUnsafeObjectKey,
  redactSecrets,
  resolveSameOrigin,
  safeCopy,
  singleFlight,
  toSafeError,
  type JsonObject,
} from "../src/index";
import { callTool } from "../src/mcp";

const BASE = "https://vpc-lattice.us-east-1.amazonaws.com";
const SERVICE_ID = "svc-0123456789abcdef0";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall) => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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
    headers: { "Content-Type": "application/json" },
  });
}

async function captureAsyncError(fn: () => Promise<unknown>): Promise<Error> {
  try {
    await fn();
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  return new Error("expected a rejection");
}

describe("redteam: SSRF and origin override", () => {
  test("host injection inside a path parameter cannot change the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });

    await client.getService("//evil.example.com/steal");
    await client.getService("https://evil.example.com/x");
    await client.getService("user@evil.example.com");

    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(new URL(call.url).origin).toBe(BASE);
      expect(new URL(call.url).host).toBe("vpc-lattice.us-east-1.amazonaws.com");
    }
  });

  test("protocol-relative, backslash and CRLF paths are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/services\r\nHost: evil.example.com")).toThrow(/foreign origin/);
    expect(new URL(client.buildUrl("https://evil.example.com/x")).origin).toBe(BASE);
    expect(resolveSameOrigin(BASE, "/services")).toBe(`${BASE}/services`);
  });

  test("base URLs with embedded credentials or a non-HTTP scheme are rejected", () => {
    expect(() => new VpcLatticeClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      /embedded credentials/
    );
    expect(() => new VpcLatticeClient({ baseUrl: "file:///etc/passwd" })).toThrow(/non-HTTP/);
    expect(() => new VpcLatticeClient({ baseUrl: "gopher://evil.example.com" })).toThrow(/non-HTTP/);
    expect(new VpcLatticeClient({ baseUrl: `${BASE}/` }).origin).toBe(BASE);
  });
});

describe("redteam: path traversal", () => {
  test("plain, encoded and double-encoded traversal segments are rejected", () => {
    const hostile = [
      "../admin",
      "..%2fadmin",
      "%2e%2e%2fadmin",
      "%2E%2E/admin",
      "%252e%252e%252fadmin",
      "svc/../../admin",
      "svc\\..\\admin",
      "svc%00admin",
    ];
    for (const value of hostile) {
      expect(() => fillPath("/services/{serviceIdentifier}", { serviceIdentifier: value })).toThrow(
        /Unsafe path parameter/
      );
    }
    expect(fillPath("/services/{serviceIdentifier}", { serviceIdentifier: SERVICE_ID })).toBe(
      `/services/${SERVICE_ID}`
    );
  });

  test("a traversal path parameter never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });

    await expect(client.deleteService("../../servicenetworks/net-1")).rejects.toThrow(
      /Unsafe path parameter/
    );
    expect(calls).toHaveLength(0);
  });

  test("encoded slashes stay inside one path segment", () => {
    const arnWithSlash = "arn:aws:vpc-lattice:us-east-1:1:service/svc-1";
    const filled = fillPath("/tags/{resourceArn}", { resourceArn: arnWithSlash });
    expect(filled).toBe(`/tags/${encodeURIComponent(arnWithSlash)}`);
    expect(filled.split("/")).toHaveLength(3);
    expect(() => assertSafePathValue("resourceArn", "..%252f..%252fadmin")).toThrow(
      /Unsafe path parameter/
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor keys are dropped instead of polluting Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new VpcLatticeClient({ fetch });
    const hostile = JSON.parse(
      '{"maxResults":2,"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted2":"yes"}}}'
    ) as JsonObject;

    await client.call("ListServices", hostile);

    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(probe.polluted2).toBeUndefined();
    expect(isUnsafeObjectKey("__proto__")).toBe(true);
    expect(isUnsafeObjectKey("constructor")).toBe(true);
    expect(isUnsafeObjectKey("maxResults")).toBe(false);

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("2");
    expect(url.searchParams.getAll("__proto__")).toEqual([]);
    expect(url.searchParams.getAll("constructor")).toEqual([]);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("safeCopy keeps data properties without triggering the prototype setter", () => {
    const source = JSON.parse('{"__proto__":{"polluted":"yes"},"name":"orders"}') as Record<
      string,
      unknown
    >;
    const copy = safeCopy(source);
    expect(copy.name).toBe("orders");
    expect(Object.prototype.hasOwnProperty.call(copy, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
  });

  test("MCP handlers reject prototype-polluting input before validation", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });
    const hostile = JSON.parse(
      '{"resourceArn":"arn:aws:x","__proto__":{"polluted":"yes"}}'
    ) as JsonObject;

    const error = await captureAsyncError(() => callTool("TagResource", hostile, client));

    expect(error.message).toMatch(/Unsafe MCP input/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CR, LF or NUL are rejected at construction and per call", async () => {
    expect(() => new VpcLatticeClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow(
      /Invalid header value/
    );
    expect(() => new VpcLatticeClient({ headers: { "Bad Name": "ok" } })).toThrow(
      /Invalid header name/
    );

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });
    await expect(
      client.listServices({}, { headers: { Authorization: "AWS4-HMAC-SHA256\nInjected: 1" } })
    ).rejects.toThrow(/Invalid header value/);
    expect(calls).toHaveLength(0);
    expect(() => assertSafeHeader("X-Trace", "value\u0000")).toThrow(/Invalid header value/);
  });

  test("query parameter values with control characters are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });

    await expect(
      client.listServices({ nextToken: "abc\r\nHost: evil.example.com" })
    ).rejects.toThrow(/Invalid query parameter/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("deeply nested and oversized payloads are rejected without recursion", async () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 50_000; i += 1) {
      deep = { child: deep };
    }
    expect(inspectJsonInput(deep)[0]).toMatch(/nested deeper/);
    expect(() => assertSafeJsonInput(deep)).toThrow(/Unsafe MCP input/);
    expect(MAX_JSON_DEPTH).toBeGreaterThan(0);

    const wide = Array.from({ length: 200_000 }, (_unused, index) => index);
    expect(inspectJsonInput(wide)[0]).toMatch(/more than/);

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VpcLatticeClient({ fetch });
    const error = await captureAsyncError(() =>
      callTool("CreateTargetGroup", { name: "tg-1", type: "IP", config: deep }, client)
    );
    expect(error.message).toMatch(/Unsafe MCP input/);
    expect(calls).toHaveLength(0);
  });

  test("cyclic payloads terminate instead of looping forever", () => {
    const cyclic: Record<string, unknown> = { name: "orders" };
    cyclic.self = cyclic;
    expect(inspectJsonInput(cyclic)).toEqual([]);
  });

  test("oversized strings are rejected by the Zod schemas quickly", async () => {
    const started = performance.now();
    await expect(callTool("ListServices", { nextToken: "a".repeat(2_000_000) })).rejects.toThrow();
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test("secret redaction stays linear on adversarial repetition", () => {
    const hostile = "token=a&".repeat(50_000) + "x".repeat(100_000);
    const started = performance.now();
    const redacted = redactSecrets(hostile);
    const elapsed = performance.now() - started;
    expect(redacted).not.toContain("token=a");
    expect(elapsed).toBeLessThan(2000);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("API errors and header descriptions never expose credentials", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const secret = "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE";
    const client = new VpcLatticeClient({ fetch, headers: { Authorization: secret }, maxRetries: 0 });

    const error = await captureAsyncError(() => client.getService(SERVICE_ID));

    expect(error).toBeInstanceOf(VpcLatticeApiError);
    expect(error.message).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(client.describeHeaders().Authorization).toBe("[redacted]");
    expect(client.describeHeaders().Accept).toBe("application/json");
  });

  test("handler errors are redacted before they reach the caller", async () => {
    const leakyFetch = (async () =>
      Promise.reject(
        new Error("refresh failed for https://idp.example.com/token?access_token=super-secret-value")
      )) as unknown as typeof globalThis.fetch;
    const client = new VpcLatticeClient({ fetch: leakyFetch, maxRetries: 0 });

    const error = await captureAsyncError(() => callTool("ListServices", {}, client));

    expect(error.message).not.toContain("super-secret-value");
    expect(error.message).toContain("[redacted]");
    expect(toSafeError(new Error("password=hunter2")).message).toBe("password=[redacted]");
  });

  test("concurrent token refresh collapses into a single in-flight request", async () => {
    let refreshes = 0;
    const refresh = singleFlight(async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-1";
    });

    const results = await Promise.all(Array.from({ length: 20 }, () => refresh()));

    expect(refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
  });

  test("a failed refresh is not cached and is retried by the next caller", async () => {
    let attempts = 0;
    const refresh = singleFlight(async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("idp unavailable");
      }
      return "token-2";
    });

    await expect(refresh()).rejects.toThrow(/idp unavailable/);
    await expect(Promise.all([refresh(), refresh()])).resolves.toEqual(["token-2", "token-2"]);
    expect(attempts).toBe(2);
  });
});
