import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { PRODUCTS_PATH, SCOPE } from "./fixtures";
import { HOSTILE_HEADER_VALUES, HOSTILE_PATH_VALUES, HOSTILE_QUERY_VALUES } from "./traversal.tmp";

const PRODUCT_TEMPLATE = `${PRODUCTS_PATH}/{productId}`;
const SAFE_PATH_VALUES: readonly string[] = ["..", "a/../../b", "a/b", "\\a", "http://evil.test"];

describe("path traversal and injection hardening", () => {
  test("rejects parent-directory segments in path parameters", () => {
    const client = new OrchidClient();
    for (const hostile of HOSTILE_PATH_VALUES) {
      expect(() => client.buildUrl(PRODUCT_TEMPLATE, { ...SCOPE, productId: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects separators and absolute paths", () => {
    const client = new OrchidClient();
    for (const hostile of SAFE_PATH_VALUES) {
      expect(() => client.buildUrl(PRODUCT_TEMPLATE, { ...SCOPE, productId: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(PRODUCT_TEMPLATE, { subscriptionId: SCOPE.subscriptionId })).toThrow(
      "Missing required path parameter"
    );
  });

  test("percent-encodes hostile query values instead of injecting them", () => {
    const client = new OrchidClient();
    for (const hostile of HOSTILE_QUERY_VALUES) {
      const url = client.buildUrl(PRODUCTS_PATH, SCOPE, { "$filter": hostile });
      expect(url.searchParams.get("$filter")).toBe(hostile);
      expect(url.hash).toBe("");
      expect(url.pathname).toBe(PRODUCTS_PATH);
    }
  });

  test("rejects CRLF header injection vectors", async () => {
    for (const hostile of HOSTILE_HEADER_VALUES) {
      const client = new OrchidClient({ headers: { "X-Test": hostile }, fetch: async () => new Response("{}") });
      await expect(client.getProduct({ ...SCOPE, productId: "p" })).rejects.toThrow("Invalid CRLF sequence");
    }
  });

  test("keeps the request origin pinned to the configured base URL", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(PRODUCT_TEMPLATE, { ...SCOPE, productId: "product" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.protocol).toBe("https:");
  });
});
