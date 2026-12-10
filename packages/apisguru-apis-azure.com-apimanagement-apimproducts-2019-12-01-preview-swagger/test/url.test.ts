import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { PRODUCTS_PATH, SCOPE } from "./fixtures";

const PRODUCT_TEMPLATE = `${PRODUCTS_PATH}/{productId}`;

describe("buildUrl path parameter hardening", () => {
  test("rejects traversal, separators and missing parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(PRODUCT_TEMPLATE, { ...SCOPE, productId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(PRODUCT_TEMPLATE, { ...SCOPE, productId: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(PRODUCT_TEMPLATE, { ...SCOPE, productId: "a\\b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(PRODUCT_TEMPLATE, { subscriptionId: SCOPE.subscriptionId })).toThrow(
      "Missing required path parameter"
    );
  });

  test("encodes reserved characters and appends the base path", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/prefix" });
    const url = client.buildUrl(PRODUCT_TEMPLATE, { ...SCOPE, productId: "a b?c" }, { $top: 1, $filter: undefined });
    expect(url.pathname).toBe(`/prefix${PRODUCTS_PATH}/a%20b%3Fc`);
    expect(url.searchParams.get("$top")).toBe("1");
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(PRODUCTS_PATH, SCOPE)).toThrow("Unsupported protocol");
  });
});
