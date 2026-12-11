import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type AppServiceCertificateOrder,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { inspectUntrustedInput, isSafePathSegment, sanitizeJsonValue } from "../src/security";

const SECRET = "rt-very-secret-bearer-value";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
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

function nested(depth: number): string {
  let payload = "1";
  for (let index = 0; index < depth; index += 1) {
    payload = `{"a":${payload}}`;
  }
  return payload;
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

/** Read an own property without triggering the prototype getter. */
function own(source: unknown, key: string): unknown {
  return Object.getOwnPropertyDescriptor(source as object, key)?.value;
}

describe("redteam: SSRF and origin override", () => {
  test("hostile path parameter cannot override the request origin", async () => {
    const client = createClient({ fetch: recordingFetch(() => json({ value: [] })).fetch });
    await expect(
      client.getOrder({
        subscriptionId: "https://attacker.test/collect",
        resourceGroupName: "rg",
        certificateOrderName: "order",
      })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("non-http base URLs and traversal paths cannot escape the origin", () => {
    const hostile = new OrchidClient({ baseUrl: "javascript:alert(1)" });
    expect(() => hostile.buildUrl("/subscriptions/s")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    const url = client.buildUrl("/../../subscriptions/s");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/s");
  });
});

describe("redteam: path traversal", () => {
  test("encoded traversal segments are refused in every path parameter", () => {
    const cases = ["..", "../secret", "..%2Fsecret", "%2e%2e%2fsecret", "%252e%252e%252fsecret", "a\\b", "a/b", "a%00b"];
    for (const value of cases) {
      expect(isSafePathSegment(value)).toBe(false);
    }
    expect(isSafePathSegment("certificate-order_1")).toBe(true);
  });

  test("SDK rejects traversal in certificateOrderName before any request", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteOrder({ subscriptionId: "s", resourceGroupName: "rg", certificateOrderName: "%2e%2e%2fadmin" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("MCP schema refuses traversal identifiers", async () => {
    const result = await tool("certificate_orders_get").handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "../../keyvault",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("path traversal");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting body keys are stripped before serialization", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"location":"westus","__proto__":{"polluted":"yes"},"constructor":{"x":1}}');
    await client.createOrUpdateOrder({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: "order",
      body: body as unknown as AppServiceCertificateOrder,
    });
    expect(calls[0]?.body).toBe('{"location":"westus"}');
    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
  });

  test("sanitizer drops own prototype keys and keeps legitimate data", () => {
    const body = JSON.parse('{"a":1,"__proto__":{"polluted":true},"constructor":{"b":2}}');
    const clean = sanitizeJsonValue(body) as Record<string, unknown>;
    expect(Object.getOwnPropertyNames(clean)).toEqual(["a"]);
    expect(own(clean, "__proto__")).toBeUndefined();
    expect(own(clean, "constructor")).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sanitizeJsonValue([{ __proto__: null, keep: 1 }])).toEqual([{ keep: 1 }]);
  });

  test("polluting query keys are dropped and MCP input is refused", async () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x","api-version":"2019-08-01"}') as Record<string, QueryValue>;
    const url = client.buildUrl("/subscriptions/s", query);
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    const result = await tool("certificate_orders_list").handler(
      JSON.parse('{"subscriptionId":"s","__proto__":{"x":1}}')
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("forbidden property");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in custom headers is rejected at construction", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow("Invalid CRLF");
  });

  test("CRLF in the bearer token never reaches the wire", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listOrders({ subscriptionId: "s" })).rejects.toThrow("Invalid CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized and deeply nested MCP input is refused cheaply", async () => {
    const get = tool("certificate_orders_get");
    const huge = await get.handler({
      subscriptionId: "s".repeat(50_000),
      resourceGroupName: "rg",
      certificateOrderName: "o",
    });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("maximum length");
    const deep = await get.handler(JSON.parse(nested(400)));
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("maximum nesting depth");
    const wide = await get.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      certificateOrderName: Array(5_000).fill("a"),
    });
    expect(wide.isError).toBe(true);
  });

  test("adversarial identifier validation stays linear", () => {
    const started = Date.now();
    const payload = `${"a".repeat(60_000)}${"../".repeat(2_000)}`;
    expect(isSafePathSegment(payload)).toBe(false);
    expect(isSafePathSegment(`${"a%2".repeat(20_000)}b`)).toBe(false);
    expect(inspectUntrustedInput({ a: { b: { c: "d" } } })).toBeNull();
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(inspectUntrustedInput(cyclic)).toContain("circular");
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and concurrent auth", () => {
  test("bearer token is redacted from transport and API errors", async () => {
    const failing: FetchLike = () => Promise.reject(new Error(`socket closed for ${SECRET}`));
    const client = new OrchidClient({ fetch: failing, accessToken: SECRET, maxRetries: 0 });
    const error = await client.listOrders({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[REDACTED]");
    }
    const unauthorized = recordingFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const apiClient = new OrchidClient({ fetch: unauthorized.fetch, accessToken: SECRET, maxRetries: 0 });
    const apiError = await apiClient.listOrders({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(apiError instanceof ApiError).toBe(true);
    if (apiError instanceof Error) {
      expect(apiError.message).not.toContain(SECRET);
    }
  });

  test("concurrent authenticated calls never duplicate or leak the token", async () => {
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 2 });
    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        client.getOrder({ subscriptionId: "s", resourceGroupName: "rg", certificateOrderName: "order" })
      )
    );
    expect(results).toHaveLength(25);
    expect(calls).toHaveLength(25);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
      expect(call.url).not.toContain(SECRET);
    }
  });
});
