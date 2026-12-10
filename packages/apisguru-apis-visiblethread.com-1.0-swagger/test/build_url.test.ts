import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

describe("OrchidClient.buildUrl", () => {
  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/documents")).toThrow("Unsupported protocol");
  });

  test("joins the base path and encodes query values", () => {
    const client = new OrchidClient({ baseUrl: "https://api.visiblethread.com/api/v1/" });
    const url = client.buildUrl("/searches/1/2", {
      matchingOnly: true,
      empty: "",
      missing: undefined,
      nothing: null,
      note: "a b&c",
    });
    expect(url.toString()).toStartWith("https://api.visiblethread.com/api/v1/searches/1/2?");
    expect(url.searchParams.get("matchingOnly")).toBe("true");
    expect(url.searchParams.get("note")).toBe("a b&c");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.has("nothing")).toBe(false);
  });

  test("buildPath percent-encodes parameters and rejects missing ones", () => {
    const client = new OrchidClient();
    expect(client.buildPath("/webscans/{scanId}/webUrls/{urlId}", { scanId: 3, urlId: 4 })).toBe(
      "/webscans/3/webUrls/4"
    );
    expect(() => client.buildPath("/documents/{docId}")).toThrow("Missing path parameter: docId");
  });
});
