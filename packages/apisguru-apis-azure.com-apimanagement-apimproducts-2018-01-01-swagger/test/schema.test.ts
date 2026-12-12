import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MAX_INPUT_BYTES, MCP_TOOLS, createMcpServer } from "../src/mcp";

const SERVICE = { subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apimService1" };
const PRODUCT = { ...SERVICE, productId: "testproduct" };
const POLICY = { ...PRODUCT, policyId: "policy" };

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) throw new Error(`tool ${name} missing`);
  return found;
}

const silentFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

describe("MCP schema edges", () => {
  test("path parameters are required and bounded", () => {
    const schema = tool("product_get").inputSchema;
    expect(schema.safeParse({ ...SERVICE }).success).toBe(false);
    expect(schema.safeParse({ ...SERVICE, productId: "" }).success).toBe(false);
    expect(schema.safeParse({ ...SERVICE, productId: "a".repeat(81) }).success).toBe(false);
    expect(schema.safeParse(PRODUCT).success).toBe(true);
  });

  test("the policy identifier accepts only the literal policy", () => {
    const schema = tool("product_policy_get").inputSchema;
    expect(schema.safeParse(POLICY).success).toBe(true);
    expect(schema.safeParse({ ...PRODUCT, policyId: "other" }).success).toBe(false);
  });

  test("api-version overrides must look like a date", () => {
    const schema = tool("product_get").inputSchema;
    expect(schema.safeParse({ ...PRODUCT, apiVersion: "2019-12-01" }).success).toBe(true);
    expect(schema.safeParse({ ...PRODUCT, apiVersion: "2019-12-01-preview" }).success).toBe(true);
    expect(schema.safeParse({ ...PRODUCT, apiVersion: "latest" }).success).toBe(false);
  });

  test("If-Match is mandatory for deletes and optional for upserts", () => {
    expect(tool("product_delete").inputSchema.safeParse(PRODUCT).success).toBe(false);
    expect(tool("product_delete").inputSchema.safeParse({ ...PRODUCT, ifMatch: "*" }).success).toBe(true);
    expect(tool("product_policy_delete").inputSchema.safeParse(POLICY).success).toBe(false);
    expect(
      tool("product_create_or_update").inputSchema.safeParse({ ...PRODUCT, body: {} }).success
    ).toBe(true);
  });

  test("control characters and unknown fields are rejected", () => {
    const schema = tool("product_get").inputSchema;
    expect(schema.safeParse({ ...SERVICE, productId: "bad\u0001id" }).success).toBe(false);
    expect(schema.safeParse({ ...PRODUCT, extra: 1 }).success).toBe(false);
  });

  test("oversized tool input is refused before the handler runs", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: silentFetch }));
    const result = await server.callTool("product_get", {
      ...PRODUCT,
      padding: "x".repeat(MAX_INPUT_BYTES + 16),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum");
  });

  test("non-object input is reported as an error, not thrown", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: silentFetch }));
    for (const input of [null, 42, "text", []]) {
      const result = await server.callTool("product_get", input);
      expect(result.isError).toBe(true);
    }
  });
});
