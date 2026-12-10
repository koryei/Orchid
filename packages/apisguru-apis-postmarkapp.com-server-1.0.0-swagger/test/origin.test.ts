import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

describe("URL guards", () => {
  test("rejects non-HTTP protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/server")).toThrow(
      "Unsupported protocol"
    );
  });

  test("keeps the configured origin for scheme-relative paths", () => {
    const url = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/server");
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
  });

  test("skips empty query values but keeps zero and false", () => {
    const url = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("/bounces", {
      count: 0,
      inactive: false,
      tag: "",
      missing: undefined,
    });
    expect(url.searchParams.get("count")).toBe("0");
    expect(url.searchParams.get("inactive")).toBe("false");
    expect(url.searchParams.has("tag")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });

  test("encodes path separators supplied through path parameters", async () => {
    const seen: string[] = [];
    const client = new OrchidClient({
      baseUrl: "https://example.test",
      maxRetries: 0,
      fetch: async (input) => {
        seen.push(String(input));
        return new Response("{}", { status: 200 });
      },
    });
    await client.getInboundMessageDetails("a/b?c=d");
    expect(seen[0]).toBe("https://example.test/messages/inbound/a%2Fb%3Fc%3Dd/details");
  });
});
