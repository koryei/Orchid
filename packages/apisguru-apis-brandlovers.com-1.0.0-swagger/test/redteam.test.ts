import { describe, expect, test } from "bun:test";
import {
  BrandLoversClient,
  type FetchLike,
  type NewTicket,
  type PageParams,
  type Product,
} from "../src/client";
import { createTokenLoader, sanitizeJson } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

const productPayload = {
  skuSellerId: "SKU-1",
  title: "Shoe",
  description: "A shoe",
  brand: "Brand",
  price: { default: 1000, offer: 900 },
  categories: ["shoes"],
  stock: 3,
  images: [],
  attributes: [],
};

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL that hides a foreign origin behind credentials", () => {
    const client = new BrandLoversClient({ baseUrl: "https://api.brandlovers.com@evil.example/marketplace/v1" });
    expect(() => client.buildUrl("/orders")).toThrow("Base URL must not contain credentials");
  });

  test("refuses a non-HTTP base URL and keeps the request on the configured origin", () => {
    expect(() => new BrandLoversClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/orders")).toThrow(
      "Unsupported protocol"
    );
    const client = new BrandLoversClient({ baseUrl: "https://api.brandlovers.com/marketplace/v1" });
    const url = client.buildUrl("/orders", undefined, { limit: 5 });
    expect(url.origin).toBe("https://api.brandlovers.com");
    expect(url.pathname).toBe("/marketplace/v1/orders");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded slashes and backslashes in path parameters", () => {
    const client = new BrandLoversClient();
    const attacks = ["..", "../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin", "..\\..\\admin", "a/b"];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/order/{orderId}", { orderId: attack })).toThrow();
    }
  });

  test("refuses control characters and oversized path parameters", () => {
    const client = new BrandLoversClient();
    expect(() => client.buildUrl("/order/{orderId}", { orderId: "ORD\u0000-1" })).toThrow("control characters");
    expect(() => client.buildUrl("/order/{orderId}", { orderId: "a".repeat(5000) })).toThrow("too long");
  });

  test("does not backtrack catastrophically on adversarial encoding", () => {
    const client = new BrandLoversClient();
    const attack = "%2e".repeat(1200);
    const started = performance.now();
    expect(() => client.buildUrl("/order/{orderId}", { orderId: attack })).toThrow();
    expect(performance.now() - started).toBeLessThan(250);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ and constructor keys from serialized JSON bodies", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BrandLoversClient({ fetch });
    const polluted = JSON.parse(
      '{"__proto__":{"isAdmin":true},"constructor":{"prototype":{"isAdmin":true}},"skuSellerId":"SKU-1"}'
    ) as unknown as Product;
    await client.op("createProduct").call(polluted);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("keeps the legitimate part of a sanitized payload intact", () => {
    const clean = sanitizeJson(productPayload) as Record<string, unknown>;
    expect(clean.skuSellerId).toBe("SKU-1");
    expect(clean.price).toEqual({ default: 1000, offer: 900 });
  });

  test("refuses a __proto__ key smuggled through query parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BrandLoversClient({ fetch });
    const query = JSON.parse('{"__proto__":"x"}') as unknown as PageParams;
    await expect(client.op("listOrders").call(query)).rejects.toThrow("Unsafe query parameter name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in the authorization header without echoing the token", async () => {
    const secret = "s3cr3t-token-value";
    const { fetch, calls } = mockFetch();
    const client = new BrandLoversClient({ fetch, maxRetries: 0, authorization: `${secret}\r\nX-Injected: 1` });
    const error = await client.op("getOrder").call({ orderId: "ORD-1" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Invalid CRLF sequence");
    expect((error as Error).message).not.toContain(secret);
    expect(calls).toHaveLength(0);
  });

  test("refuses CRLF and invalid names in custom headers", async () => {
    const { fetch } = mockFetch();
    const crlf = new BrandLoversClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(crlf.op("listOrders").call()).rejects.toThrow("Invalid CRLF sequence");
    const badName = new BrandLoversClient({ fetch, maxRetries: 0, headers: { "X Trace: 1": "value" } });
    await expect(badName.op("listOrders").call()).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: payload denial of service", () => {
  test("refuses oversized payload strings", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BrandLoversClient({ fetch });
    const huge = { ...productPayload, description: "a".repeat(9000) } as unknown as Product;
    await expect(client.op("createProduct").call(huge)).rejects.toThrow("too long");
    expect(calls).toHaveLength(0);
  });

  test("refuses deeply nested payloads", async () => {
    const { fetch } = mockFetch();
    const client = new BrandLoversClient({ fetch });
    let nested: Record<string, unknown> = { body: "leaf" };
    for (let depth = 0; depth < 40; depth += 1) {
      nested = { customer: nested };
    }
    await expect(client.op("createTicket").call(nested as unknown as NewTicket)).rejects.toThrow(
      "nesting is too deep"
    );
  });
});

describe("redteam: concurrent OAuth refresh race", () => {
  test("performs a single refresh for concurrent callers", async () => {
    let refreshes = 0;
    const loader = createTokenLoader(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all([loader.load(), loader.load(), loader.load(), loader.load()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(loader.busy()).toBe(false);
  });

  test("clears a rejected refresh so the next caller can retry", async () => {
    let attempts = 0;
    const loader = createTokenLoader(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });
    await expect(loader.load()).rejects.toThrow("refresh failed");
    await expect(loader.load()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });
});
