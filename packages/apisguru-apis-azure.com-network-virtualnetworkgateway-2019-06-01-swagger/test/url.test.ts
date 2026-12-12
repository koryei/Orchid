import { describe, expect, test } from "bun:test";
import { AzureClient } from "../src/client";
import { BASE, baseClient, originOf } from "./patch";

describe("URL hardening", () => {
  test("a protocol-relative path cannot leave the configured origin", () => {
    const url = baseClient().buildUrl("//evil.test/subscriptions");
    expect(url.origin).toBe(BASE);
    expect(url.hostname).toBe("management.azure.com");
    expect(originOf("//evil.test/x")).toBe(BASE);
  });

  test("a relative path without a leading slash is normalised", () => {
    expect(baseClient().buildUrl("subscriptions/abc").pathname).toBe("/subscriptions/abc");
  });

  test("query values are dropped when empty and stringified otherwise", () => {
    const url = baseClient().buildUrl("/subscriptions", {
      empty: "",
      missing: undefined,
      nothing: null,
      count: 3,
      flag: false,
      text: "a b",
    });
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.has("nothing")).toBe(false);
    expect(url.searchParams.get("count")).toBe("3");
    expect(url.searchParams.get("flag")).toBe("false");
    expect(url.searchParams.get("text")).toBe("a b");
  });

  test("a base URL with a trailing slash keeps a single separator", () => {
    const client = new AzureClient({ baseUrl: `${BASE}/` });
    expect(client.buildUrl("/subscriptions").pathname).toBe("/subscriptions");
  });

  test("a non-http protocol is rejected", () => {
    const client = new AzureClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});
