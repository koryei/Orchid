import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { HardenedClient, safeCallTool, safeJsonBody, singleFlightToken } from "../src/secure";
import { assertSafePayload, cleanPathValue, redact } from "../src/safety";
import { RESOURCE_GROUP, SERVICE_NAME, SUB_ID } from "./fixtures";

const SERVICE_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}`;
const SERVICE_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME };

function mockFetch(body: unknown = { ok: true }): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)));
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, urls };
}

/** Untrusted string shaped by JSON.parse so no cast to `any` is needed. */
function hostile(literal: string): string {
  return JSON.parse(literal) as unknown as string;
}

describe("red team: SSRF and origin override", () => {
  test("refuses non-http(s) schemes, embedded credentials and callers-supplied origins", async () => {
    expect(() => new HardenedClient({ baseUrl: "ftp://evil.test" })).toThrow("Unsupported protocol");
    expect(() => new HardenedClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new HardenedClient({ baseUrl: "https://user:pass@evil.test" })).toThrow("must not contain credentials");
    const { fetch, urls } = mockFetch();
    const client = new HardenedClient({ fetch, subscriptionId: SUB_ID, baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(SERVICE_TEMPLATE, SERVICE_PARAMS);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    await client.servicesGet(SERVICE_PARAMS);
    expect(urls[0]?.origin).toBe("https://management.azure.com");
  });
});

describe("red team: path traversal", () => {
  test("refuses ../, encoded dot segments, encoded slashes and backslashes", () => {
    const attacks = ["../../etc/passwd", "..%2f..%2fadmin", "%2e%2e%2fsecrets", "a%2Fb", "a%252Fb", "..\\windows"];
    for (const attack of attacks) {
      expect(() => cleanPathValue(hostile(JSON.stringify(attack)))).toThrow("Unsafe path parameter");
    }
    const client = new HardenedClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl(SERVICE_TEMPLATE, { ...SERVICE_PARAMS, serviceName: "%2e%2e" })).toThrow(
      "Unsafe path parameter"
    );
    expect(client.buildUrl(SERVICE_TEMPLATE, SERVICE_PARAMS).pathname).toContain(`/Spring/${SERVICE_NAME}`);
  });
});

describe("red team: prototype pollution", () => {
  test("refuses __proto__/constructor/prototype keys in bodies and query objects", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
    expect(() => safeJsonBody(polluted)).toThrow("Unsafe object key: __proto__");
    expect(() => safeJsonBody(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const client = new HardenedClient({ subscriptionId: SUB_ID });
    const query = JSON.parse('{"__proto__":"x"}') as unknown as Record<string, string>;
    expect(() => client.buildUrl(SERVICE_TEMPLATE, SERVICE_PARAMS, query)).toThrow("Unsafe query parameter");
    expect(safeJsonBody({ tags: { a: "b" } })).toBe('{"tags":{"a":"b"}}');
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("bounds nesting depth, array size and payload length", () => {
    let deep: unknown = "leaf";
    for (let index = 0; index < 500; index += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow("Payload nesting too deep");
    expect(() => safeJsonBody({ huge: "x".repeat(200_000) })).toThrow("Payload too large");
    expect(() => assertSafePayload({ many: new Array(5_000).fill(1) })).toThrow("Payload array too large");
    expect(safeJsonBody({ ok: [1, 2, 3] })).toBe('{"ok":[1,2,3]}');
  });

  test("Zod MCP schemas reject hostile path input quickly", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB_ID }));
    const started = Date.now();
    const result = await server.callTool("services_get", { ...SERVICE_PARAMS, serviceName: "a".repeat(60_000) });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
    const redos = await server.callTool("services_get", { ...SERVICE_PARAMS, serviceName: `${"a".repeat(63)}!` });
    expect(redos.isError).toBe(true);
    const deep = await safeCallTool(server, "services_get", JSON.parse('{"a":{"b":{"c":{"d":{"e":{"f":{"g":{"h":{"i":1}}}}}}}}}'));
    expect(deep.isError).toBe(true);
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF in custom headers, auth tokens and query values", async () => {
    const { fetch } = mockFetch();
    const injected = new HardenedClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: JSON.parse('{"X-Trace":"ok\\r\\nX-Injected: 1"}') as unknown as Record<string, string>,
    });
    await expect(injected.servicesGet(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const badToken = new HardenedClient({ fetch, subscriptionId: SUB_ID, accessToken: hostile('"a\\r\\nX-Evil: 1"') });
    await expect(badToken.servicesGet(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const client = new HardenedClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl(SERVICE_TEMPLATE, SERVICE_PARAMS, { filter: hostile('"a\\r\\nSet-Cookie: x"') })
    ).toThrow("Invalid CRLF sequence");
  });
});

describe("red team: token leakage and refresh races", () => {
  test("never echoes bearer tokens in errors or tool output", async () => {
    const secret = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    expect(redact(`Bearer ${secret}`)).not.toContain(secret);
    const refresher = singleFlightToken(async () => {
      throw new Error(`refresh rejected for Bearer ${secret}`);
    });
    const failure = await refresher().catch((error: unknown) => error);
    expect(failure instanceof Error).toBe(true);
    expect(String(failure)).not.toContain(secret);

    const leaking: FetchLike = async () =>
      new Response(JSON.stringify({ error: `Bearer ${secret}` }), { status: 200, headers: { "Content-Type": "application/json" } });
    const server = createMcpServer(new OrchidClient({ fetch: leaking, subscriptionId: SUB_ID }));
    const result = await safeCallTool(server, "services_get", SERVICE_PARAMS);
    expect(result.content[0]?.text).not.toContain(secret);
    expect(result.content[0]?.text).toContain("[redacted]");
  });

  test("coalesces concurrent OAuth refreshes into one token request", async () => {
    let refreshes = 0;
    const token = singleFlightToken(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const values = await Promise.all(Array.from({ length: 20 }, () => token()));
    expect(refreshes).toBe(1);
    expect(new Set(values).size).toBe(1);

    const { fetch } = mockFetch();
    const client = new HardenedClient({ fetch, subscriptionId: SUB_ID, accessToken: token });
    await Promise.all([client.servicesGet(SERVICE_PARAMS), client.servicesGet(SERVICE_PARAMS)]);
    expect(refreshes).toBe(1);
  });
});
