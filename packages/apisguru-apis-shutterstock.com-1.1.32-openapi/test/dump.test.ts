import { expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

test("endpoint manifest covers the Shutterstock API surface", () => {
  const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
  expect(paths.has("/v2/images/search")).toBe(true);
  expect(paths.has("/v2/oauth/access_token")).toBe(true);
  expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "DELETE").length).toBeGreaterThanOrEqual(8);
});
