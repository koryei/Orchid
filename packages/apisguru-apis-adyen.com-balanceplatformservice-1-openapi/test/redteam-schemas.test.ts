import { describe, expect, test } from "bun:test";
import { BalancePlatformClient } from "../src/client";
import { callTool, findTool } from "../src/mcp";
import { jsonObjectSchema, transactionRuleBaseSchema } from "../src/schemas";

function silentClient(): BalancePlatformClient {
  const fetchImpl = (async (): Promise<Response> =>
    new Response("{}", { status: 200 })) as unknown as typeof globalThis.fetch;
  return new BalancePlatformClient({ fetch: fetchImpl });
}

function nestedJson(depth: number): string {
  return `${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`;
}

describe("red-team: MCP schema denial of service", () => {
  test("deeply nested JSON is rejected by the free-form object schema", () => {
    const payload = JSON.parse(nestedJson(200)) as unknown;

    const result = jsonObjectSchema.safeParse(payload);

    expect(result.success).toBe(false);
  });

  test("prototype-polluting keys are rejected by the free-form object schema", () => {
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as unknown;
    const nested = JSON.parse('{"owner":{"constructor":{"prototype":{"admin":true}}}}') as unknown;

    expect(jsonObjectSchema.safeParse(polluted).success).toBe(false);
    expect(jsonObjectSchema.safeParse(nested).success).toBe(false);
  });

  test("oversized strings are rejected before any handler runs", async () => {
    const client = silentClient();
    expect(findTool("createTransactionRule")?.inputSchema).toBeDefined();

    await expect(
      callTool(
        "createTransactionRule",
        {
          type: "blockList",
          description: "d".repeat(100_000),
          reference: "REF-1",
          interval: { type: "perTransaction" },
        },
        client
      )
    ).rejects.toThrow();
  });

  test("ReDoS-shaped input is handled by the bounded string schema", () => {
    const evil = `${"a".repeat(5000)}!`;

    const result = transactionRuleBaseSchema.safeParse({
      type: "velocity",
      description: evil,
      reference: "REF",
      interval: { type: "daily" },
    });

    expect(result.success).toBe(false);
  });

  test("path ids carrying traversal or control characters are rejected by the tool schema", () => {
    const tool = findTool("getAccountHolder");
    expect(tool).toBeDefined();

    for (const id of ["../admin", "%2e%2e/admin", "AH1\r\nX: 1", "AH1/../../x", "A".repeat(300)]) {
      expect(tool?.inputSchema.safeParse({ id }).success).toBe(false);
    }
    expect(tool?.inputSchema.safeParse({ id: "AH1" }).success).toBe(true);
  });
});
