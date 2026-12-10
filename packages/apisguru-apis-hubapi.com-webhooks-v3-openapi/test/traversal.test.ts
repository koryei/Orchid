import { describe, expect, it } from "bun:test";
import { SDK_ENDPOINTS, createClient } from "../src/index";

describe("path parameter hardening", () => {
  it("rejects traversal sequences in path parameters", async () => {
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint).toBeDefined();
    const client = createClient({ baseUrl: "https://api.example.test" });
    const error = await client
      .request(endpoint as (typeof SDK_ENDPOINTS)[number], { pathParams: { appId: "../../admin" } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
  });
});
