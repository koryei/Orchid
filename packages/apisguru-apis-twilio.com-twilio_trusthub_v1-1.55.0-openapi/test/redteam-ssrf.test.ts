import { describe, expect, test } from "bun:test";
import { buildUrl, createClient, type FetchLike } from "../src/client.js";
import { assertBaseUrl } from "../src/security.js";

const BASE = "https://trusthub.sandbox.test";

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL with a non http scheme or embedded credentials", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/Policies")).toThrow();
    expect(() => buildUrl("gopher://trusthub.test", "/v1/Policies")).toThrow();
    expect(() => buildUrl("https://user:pw@trusthub.test", "/v1/Policies")).toThrow();
    expect(() => buildUrl("https://trusthub.test/?next=https://evil.test", "/v1/Policies")).toThrow();
    expect(() => buildUrl("https://trusthub.test/#frag", "/v1/Policies")).toThrow();
    expect(() => assertBaseUrl("javascript:alert(1)")).toThrow();
  });

  test("keeps the configured origin when a path parameter tries to retarget it", () => {
    const escapes = ["//evil.test", "..%2f..%2fevil.test", "\\\\evil.test", "a/b", "..", "a\u0000b"];
    for (const attempt of escapes) {
      expect(() => buildUrl(BASE, "/v1/CustomerProfiles/{Sid}", { Sid: attempt })).toThrow();
    }
    const hostnames = ["evil.test", "@evil.test", "trusthub.test@evil.test", "https:evil.test"];
    for (const attempt of hostnames) {
      const url = buildUrl(BASE, "/v1/CustomerProfiles/{Sid}", { Sid: attempt });
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v1/CustomerProfiles/")).toBe(true);
    }
    const safe = buildUrl(BASE, "/v1/CustomerProfiles/{Sid}", { Sid: "BU123" });
    expect(safe.origin).toBe(BASE);
    expect(safe.pathname).toBe("/v1/CustomerProfiles/BU123");
  });

  test("the client refuses a hostile base URL before any request is sent", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    };
    expect(() => createClient({ baseUrl: "javascript:alert(1)", fetch })).toThrow();
    expect(() => createClient({ baseUrl: "ftp://evil.test", fetch })).toThrow();
    expect(() => createClient({ baseUrl: "https://user:pw@evil.test", fetch })).toThrow();
    expect(calls).toBe(0);
    const client = createClient({ baseUrl: `${BASE}/`, fetch });
    expect(client.baseUrl).toBe(BASE);
    await client.listPolicies();
    expect(calls).toBe(1);
  });
});
