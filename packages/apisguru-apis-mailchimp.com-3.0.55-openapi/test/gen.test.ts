import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { OPERATIONS } from "../src/operations";
import { operationSchema, toolName } from "../src/mcp";

describe("operation schemas", () => {
  test("every schema is a strict Zod object", () => {
    for (const operation of OPERATIONS) {
      const schema = operationSchema(operation);
      expect(schema).toBeInstanceOf(z.ZodObject);
      expect(schema.safeParse({ unknown_key: 1 }).success).toBe(false);
    }
  });

  test("query params accept scalars and arrays, path params stay required", () => {
    const root = OPERATIONS.find((operation) => operation.operationId === "getRoot");
    if (!root) {
      throw new Error("getRoot missing");
    }
    const schema = operationSchema(root);
    expect(schema.safeParse({ fields: "id", exclude_fields: ["a", "b"] }).success).toBe(true);
    expect(schema.safeParse({ fields: 42 }).success).toBe(false);

    const member = OPERATIONS.find((operation) => operation.operationId === "postListsIdMembers");
    if (!member) {
      throw new Error("postListsIdMembers missing");
    }
    const memberSchema = operationSchema(member);
    expect(memberSchema.safeParse({ list_id: "l", body: { email_address: "a@b.co" } }).success).toBe(
      true
    );
    expect(memberSchema.safeParse({ list_id: "l" }).success).toBe(false);
  });

  test("tool names are stable and unique across the catalogue", () => {
    const names = OPERATIONS.map((operation) => toolName(operation.operationId));
    expect(new Set(names).size).toBe(OPERATIONS.length);
    expect(toolName("getEcommerceStoresIdPromocodesId")).toBe("get_ecommerce_stores_id_promocodes_id");
  });
});
