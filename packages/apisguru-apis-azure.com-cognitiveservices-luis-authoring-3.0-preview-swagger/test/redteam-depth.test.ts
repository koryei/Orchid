import { describe, expect, test } from "bun:test";
import type { FetchLike } from "../src/client";
import { createHardenedClient } from "../src/hardened";
import { HARDENED_MCP_TOOLS } from "../src/mcp-hardened";
import { assertSafeQuery } from "../src/security";

const APP_ID = "363187f1-c573-46b3-bc4c-ae01d686e68e";

function recorder(): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetch: FetchLike = async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  return { fetch, urls };
}

describe("redteam depth: remaining hostile inputs", () => {
  test("query values carrying control characters are refused", () => {
    expect(() => assertSafeQuery("take", "10\u0000")).toThrow("Invalid query parameter: take");
    expect(() => assertSafeQuery("__proto__", "x")).toThrow("Unsafe query key rejected");
    expect(() => assertSafeQuery("take", "10")).not.toThrow();
  });

  test("a URL-like path parameter is refused before any request", async () => {
    const { fetch, urls } = recorder();
    const client = createHardenedClient({ fetch, baseUrl: "https://example.test/api" });
    await expect(client.call("Apps_Get", { pathParams: { appId: "https://evil.test/steal" } })).rejects.toThrow(
      "Invalid path parameter: appId"
    );
    expect(urls).toHaveLength(0);
    const sent = client.buildUrl("/apps/{appId}", { appId: "evil.test" });
    expect(sent.origin).toBe("https://example.test");
    expect(sent.pathname).toBe("/api/apps/evil.test");
  });

  test("MCP hardened handler refuses traversal path params without calling the SDK", async () => {
    const tool = HARDENED_MCP_TOOLS.find((entry) => entry.operationId === "Apps_Get");
    if (!tool) {
      throw new Error("Apps_Get tool missing");
    }
    const result = await tool.handler({ path: { appId: "../../admin" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid path parameter: appId");
    expect(tool.inputSchema.safeParse({ path: { appId: "../../admin" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { appId: APP_ID } }).success).toBe(true);
  });

  test("encoded null bytes are refused in path parameters", () => {
    const client = createHardenedClient({ fetch: recorder().fetch });
    expect(() => client.buildUrl("/apps/{appId}", { appId: "a%00b" })).toThrow("Invalid path parameter: appId");
    expect(() => client.buildUrl("/apps/{appId}", { appId: "" })).toThrow("Invalid path parameter: appId");
  });
});
