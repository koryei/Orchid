import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

describe("url safety", () => {
  test("keeps every request on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["//evil.example.test/steal", "https://evil.example.test/steal", "/a/../../b"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
  });

  test("rejects non-http(s) base urls", () => {
    for (const bad of ["ftp://example.test", "file:///etc/passwd", "javascript:alert(1)"]) {
      expect(() => new OrchidClient({ baseUrl: bad }).buildUrl("/x")).toThrow();
    }
  });

  test("drops empty query values and preserves encoded path segments", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/a%2Fb/registries", { "api-version": "2019-05-01", skip: "" });
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(url.pathname).toBe("/subscriptions/a%2Fb/registries");
  });
});
