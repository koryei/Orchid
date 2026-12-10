import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import type { FetchLike } from "../src/http";

const fetchStub: FetchLike = async () =>
  new Response(JSON.stringify({ value: [] }), { status: 200 });

describe("base URL handling", () => {
  test("rejects non-HTTP protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///tmp" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("normalises a trailing slash and keeps the management.azure.com origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/", fetch: fetchStub });
    const url = client.buildUrl("/subscriptions/s1", { $top: 1 });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/s1");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01-preview");
  });

  test("drops empty query values", () => {
    const client = new OrchidClient({ fetch: fetchStub });
    const url = client.buildUrl("/x", { a: "", b: null, c: undefined, d: 0, e: false });
    expect(url.searchParams.has("a")).toBe(false);
    expect(url.searchParams.has("b")).toBe(false);
    expect(url.searchParams.has("c")).toBe(false);
    expect(url.searchParams.get("d")).toBe("0");
    expect(url.searchParams.get("e")).toBe("false");
  });
});
