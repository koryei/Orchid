import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ChildScope, type FetchLike, type ProductScope } from "../src/client";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const product: ProductScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg",
  serviceName: "svc",
  productId: "prod 1",
};

const child: ChildScope = { ...product, childId: "child 1" };

const BASE = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/products/prod%201";

function recorder(status = 200, payload: unknown = { ok: true }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetch: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const text = payload === undefined ? null : JSON.stringify(payload);
    const extra: Record<string, string> = status === 200 ? { ETag: '"tag-9"' } : {};
    return new Response(text, { status, headers: { "Content-Type": "application/json", ...extra } });
  };
  return { fetch, calls };
}

describe("link, policy, wiki and subscription endpoints", () => {
  test("api link collection and single link operations", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.listProductApiLinks(product, { top: 2 });
    await client.getProductApiLink(child);
    await client.createOrUpdateProductApiLink(child, { properties: {} });
    await client.deleteProductApiLink(child);
    expect(calls.map((call: Recorded) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${BASE}/apiLinks`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
    expect(calls[1]?.url.pathname).toBe(`${BASE}/apiLinks/child%201`);
    expect(calls[2]?.body).toBe('{"properties":{}}');
  });

  test("group link operations target the groupLinks collection", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.listProductGroupLinks(product);
    await client.getProductGroupLink(child);
    await client.createOrUpdateProductGroupLink(child, {});
    await client.deleteProductGroupLink(child);
    expect(calls.map((call: Recorded) => call.url.pathname)).toEqual([
      `${BASE}/groupLinks`,
      `${BASE}/groupLinks/child%201`,
      `${BASE}/groupLinks/child%201`,
      `${BASE}/groupLinks/child%201`,
    ]);
  });

  test("policy get forwards the format query parameter", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getProductPolicy(child, { format: "rawxml" });
    expect(calls[0]?.url.pathname).toBe(`${BASE}/policies/child%201`);
    expect(calls[0]?.url.searchParams.get("format")).toBe("rawxml");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("wiki update and delete use PATCH and DELETE with If-Match", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.updateProductWiki(product, { properties: {} }, { ifMatch: '"w1"' });
    await client.deleteProductWiki(product, { ifMatch: '"w2"' });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"w1"');
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.url.pathname).toBe(`${BASE}/wikis/default`);
  });

  test("subscription listing carries the list filters", async () => {
    const { fetch, calls } = recorder(200, { value: [] });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const page = await client.listProductSubscriptions(product, { filter: "state eq 'active'", skip: 4 });
    expect(page).toEqual({ value: [] });
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("4");
  });

  test("HEAD 204 reports existence without an ETag", async () => {
    const { fetch } = recorder(204, undefined);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.checkProductApiExists(child)).resolves.toEqual({ exists: true, etag: null, status: 204 });
  });

  test("HEAD 404 surfaces an ApiError carrying the status", async () => {
    const { fetch } = recorder(404, undefined);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.checkProductGroupExists(child).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });
});

describe("error handling details", () => {
  test("non-JSON error bodies are surfaced as text", async () => {
    const fetch: FetchLike = async () => new Response("boom", { status: 500 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getProduct(product).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("boom");
      expect(error.name).toBe("ApiError");
    }
  });

  test("empty successful bodies resolve to undefined", async () => {
    const fetch: FetchLike = async () => new Response(null, { status: 200 });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProduct(product)).resolves.toBeUndefined();
  });

  test("network failures are retried and then rethrown", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      throw new Error("socket closed");
    };
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getProduct(product)).rejects.toThrow("socket closed");
    expect(calls).toBe(2);
  });

  test("Retry-After is honoured on 503 before the retry", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return calls === 1
        ? new Response("{}", { status: 503, headers: { "Retry-After": "0" } })
        : new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getProduct(product)).resolves.toEqual({});
    expect(calls).toBe(2);
  });

  test("an injected base URL with a path keeps the path prefix", () => {
    const client = new OrchidClient({ baseUrl: "https://proxy.example.test/api/" });
    expect(client.buildUrl("/products").toString()).toBe(
      "https://proxy.example.test/api/products?api-version=2023-03-01-preview"
    );
  });

  test("apiVersion and extra headers are configurable", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, apiVersion: "2022-01-01", headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await client.getProduct(product);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-01-01");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("empty query values are dropped from the URL", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/products", { a: "", b: null, c: undefined, d: 0, e: false });
    expect(url.searchParams.has("a")).toBe(false);
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.searchParams.has("c")).toBe(false);
    expect(url.searchParams.get("d")).toBe("0");
    expect(url.searchParams.get("e")).toBe("false");
  });

  test("control characters in the request path are refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/products\nX: 1")).toThrow("control characters");
    expect(() => client.buildUrl("")).toThrow("must not be empty");
  });
});
