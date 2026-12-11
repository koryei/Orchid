import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike, type Registry } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REG = "myRegistry";
const BASE = { subscriptionId: SUB, resourceGroupName: RG, registryName: REG };

const okFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [] }), { status: 200, headers: { "Content-Type": "application/json" } });

const errorMessage = async (promise: Promise<unknown>): Promise<string> => {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected the attack to be refused");
};

const tool = (name: string) => {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`tool ${name} missing`);
  }
  return found;
};

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative and dot-dot origin overrides", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["https://evil.test/steal", "//evil.test/steal", "/../../evil.test/steal"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
  });

  test("refuses non-http(s) base urls used as an SSRF pivot", () => {
    for (const bad of ["file:///etc/passwd", "gopher://127.0.0.1:6379", "javascript:alert(1)"]) {
      expect(() => new OrchidClient({ baseUrl: bad }).buildUrl("/x")).toThrow();
    }
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses dot-dot, encoded dot-dot, encoded slashes and control bytes", async () => {
    const client = createClient({ fetch: okFetch });
    const hostile = ["../../subscriptions/other", "..%2f..%2fadmin", "%2e%2e%2fadmin", "a/b", "a\\b", "a\u0000b"];
    for (const registryName of hostile) {
      const message = await errorMessage(client.registriesGet({ ...BASE, registryName }));
      expect(message).toContain("Invalid path parameter");
    }
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ keys in a JSON body", async () => {
    const client = createClient({ fetch: okFetch });
    const polluted = JSON.parse('{"location":"westus","sku":{"name":"Basic"},"__proto__":{"polluted":true}}');
    const message = await errorMessage(client.registriesCreate({ ...BASE, body: polluted as unknown as Registry }));
    expect(message).toContain("Unsafe request body rejected");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("refuses constructor.prototype chains in nested bodies", async () => {
    const client = createClient({ fetch: okFetch });
    const nested = JSON.parse('{"location":"westus","sku":{"name":"Basic"},"tags":{"constructor":{"prototype":{}}}}');
    const message = await errorMessage(client.registriesCreate({ ...BASE, body: nested as unknown as Registry }));
    expect(message).toContain("Unsafe request body rejected");
  });

  test("drops __proto__ from query parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const query = JSON.parse('{"api-version":"2019-05-01","__proto__":"evil"}');
    const url = client.buildUrl("/providers/Microsoft.ContainerRegistry/operations", query);
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in custom headers and in the bearer token", async () => {
    const headerClient = createClient({ fetch: okFetch, headers: { "X-Test": "a\r\nSet-Cookie: session=1" } });
    expect(await errorMessage(headerClient.registriesGet(BASE))).toContain("Invalid CRLF sequence");
    const tokenClient = createClient({ fetch: okFetch, accessToken: "abc\r\nX-Injected: 1" });
    expect(await errorMessage(tokenClient.registriesGet(BASE))).toContain("Invalid CRLF sequence");
  });

  test("refuses malformed header names", async () => {
    const client = createClient({ fetch: okFetch, headers: { "Bad Header": "value" } });
    expect(await errorMessage(client.registriesGet(BASE))).toContain("Invalid header name");
  });
});

describe("redteam: ReDoS and denial of service in MCP schemas", () => {
  test("refuses oversized payloads, deep nesting and very long names", async () => {
    const get = tool("registries_get");
    const oversized = await get.handler({ ...BASE, apiVersion: "x".repeat(70_000) });
    expect(oversized.isError).toBe(true);

    let deep: unknown = "leaf";
    for (let index = 0; index < 200; index += 1) {
      deep = { nested: deep };
    }
    const nested = await get.handler(deep);
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("Invalid input");

    const longName = await get.handler({ ...BASE, registryName: "a".repeat(100_000) });
    expect(longName.isError).toBe(true);
  });

  test("refuses unbounded records in webhook headers", async () => {
    const create = tool("webhooks_create");
    const huge: Record<string, string> = {};
    for (let index = 0; index < 500; index += 1) {
      huge[`h${index}`] = "v";
    }
    const result = await create.handler({
      ...BASE,
      webhookName: "myWebhook",
      body: {
        location: "westus",
        properties: { actions: ["push"], serviceUri: "https://example.test", customHeaders: huge },
      },
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and concurrent refresh races", () => {
  test("never leaks the bearer token in error messages", async () => {
    const token = "super-secret-token-value";
    const leakingFetch: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const client = createClient({ fetch: leakingFetch, accessToken: token, maxRetries: 0 });
    const message = await errorMessage(client.registriesGet(BASE));
    expect(message).not.toContain(token);
    expect(message).toContain("[REDACTED]");
  });

  test("concurrent requests keep isolated abort signals and redacted failures", async () => {
    const token = "concurrent-secret-token";
    const signals: AbortSignal[] = [];
    const racingFetch: FetchLike = async (_input, init) => {
      if (init?.signal) {
        signals.push(init.signal);
      }
      return new Response(JSON.stringify({ error: `Bearer ${token} expired` }), { status: 401 });
    };
    const client = createClient({ fetch: racingFetch, accessToken: token, maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 5 }, () => errorMessage(client.registriesGet(BASE))));
    for (const message of results) {
      expect(message).not.toContain(token);
      expect(message).toContain("HTTP 401");
    }
    expect(new Set(signals).size).toBe(5);
  });
});
