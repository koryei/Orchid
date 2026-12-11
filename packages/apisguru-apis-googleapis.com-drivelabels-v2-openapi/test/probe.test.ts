import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { isBoundedInput, sanitizePathValue } from "../src/security";

const fetchOk: FetchLike = async () => new Response("{}", { status: 200 });

describe("query-string hardening", () => {
  test("encodes hostile query values instead of splicing them into the URL", () => {
    const client = new OrchidClient({ fetch: fetchOk });
    const url = client.buildUrl("/v2/labels", undefined, {
      pageToken: "a&b=c#fragment",
      customer: "customers/../../etc",
    });
    expect(url.hash).toBe("");
    expect(url.searchParams.get("pageToken")).toBe("a&b=c#fragment");
    expect(url.searchParams.get("customer")).toBe("customers/../../etc");
    expect(url.pathname).toBe("/v2/labels");
  });

  test("drops empty and null query values", () => {
    const client = new OrchidClient({ fetch: fetchOk });
    const url = client.buildUrl("/v2/labels", undefined, { pageToken: "", view: null });
    expect(url.search).toBe("");
  });

  test("encodes path segments while preserving separator slashes", () => {
    expect(sanitizePathValue("labels/a b:c")).toBe("labels/a%20b%3Ac");
  });

  test("bounded guard accepts primitives and rejects hostile keys", () => {
    expect(isBoundedInput(42)).toBe(true);
    expect(isBoundedInput(null)).toBe(true);
    const hostile = JSON.parse('{"ok":1,"constructor":{"prototype":{"x":1}}}');
    expect(isBoundedInput(hostile)).toBe(false);
    const longKey = { ["k".repeat(200)]: 1 };
    expect(isBoundedInput(longKey)).toBe(false);
  });
});
