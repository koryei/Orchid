import { describe, expect, test } from "bun:test";
import { createClient } from "../src/index";

describe("public entry point", () => {
  test("re-exports the SDK factory", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/providers/Microsoft.Capacity/operations").origin).toBe("https://management.azure.com");
  });
});
