/**
 * Table-driven surface tests.
 *
 * The SDK and the MCP server are both generated from `RAM_ENDPOINTS`, so these
 * tests pin the table itself: every row is well formed, every field kind has a
 * schema, and the generated schemas reject malformed input.
 */
import { describe, expect, test } from "bun:test";
import { RamClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";
import {
  RAM_ENDPOINTS,
  RAM_OPERATIONS,
  bodyParams,
  methodName,
  operationPath,
  parseFields,
  queryParams,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/endpoints";
import { operationSchema } from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/schemas";

describe("endpoint table", () => {
  test("every row has a method, an absolute path and a unique operation id", () => {
    expect(RAM_ENDPOINTS).toHaveLength(34);
    const ids = new Set(RAM_ENDPOINTS.map(([, , operationId]) => operationId));
    expect(ids.size).toBe(RAM_ENDPOINTS.length);
    for (const [method, path] of RAM_ENDPOINTS) {
      expect(["POST", "DELETE"]).toContain(method);
      expect(path.startsWith("/")).toBe(true);
    }
  });

  test("the operation index mirrors the rows", () => {
    expect(RAM_OPERATIONS.size).toBe(RAM_ENDPOINTS.length);
    const deleteShare = RAM_OPERATIONS.get("DeleteResourceShare");
    expect(deleteShare?.method).toBe("DELETE");
    expect(deleteShare?.fields.map((f) => f.name)).toEqual(["resourceShareArn", "clientToken"]);
    expect(deleteShare?.fields.every((f) => f.query)).toBe(true);
  });

  test("parseFields understands required and query markers", () => {
    const fields = parseFields("resourceShareArn:arn!q maxResults:maxq name:name150");
    expect(fields).toEqual([
      { name: "resourceShareArn", kind: "arn", required: true, query: true },
      { name: "maxResults", kind: "max", required: false, query: true },
      { name: "name", kind: "name150", required: false, query: false },
    ]);
    expect(parseFields("")).toEqual([]);
  });

  test("query and body projections drop absent values", () => {
    const fields = parseFields("arn:arn!q maxResults:maxq tags:tags");
    const input = { arn: "a", tags: [] };
    expect(queryParams(fields, input)).toEqual({ arn: "a" });
    expect(bodyParams(fields, input)).toEqual({ arn: "a", tags: [] });
    expect(operationPath("/x", fields, input)).toBe("/x?arn=a");
    expect(operationPath("/x", fields, {})).toBe("/x");
  });

  test("methodName lowercases only the first character", () => {
    expect(methodName("GetResourceShares")).toBe("getResourceShares");
    expect(methodName("TagResource")).toBe("tagResource");
  });

  test("the client exposes one generated method per operation", () => {
    const client = new RamClient({ fetch: globalThis.fetch });
    for (const [, , operationId] of RAM_ENDPOINTS) {
      const method = (client as unknown as Record<string, unknown>)[methodName(operationId)];
      expect(typeof method).toBe("function");
    }
    expect(SDK_ENDPOINTS).toHaveLength(RAM_ENDPOINTS.length);
  });

  test("an unknown operation id rejects instead of sending a request", async () => {
    const client = new RamClient({ fetch: globalThis.fetch });
    await expect(
      client.call("NoSuchOperation" as (typeof RAM_ENDPOINTS)[number][2])
    ).rejects.toThrow(/Unknown operation/);
  });
});

describe("generated MCP schemas", () => {
  test("required fields are enforced and unknown fields are rejected", () => {
    const tool = findTool("CreatePermission");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        name: "p",
        resourceType: "ec2:subnet",
        policyTemplate: "{}",
        extra: true,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        name: "p",
        resourceType: "ec2:subnet",
        policyTemplate: "{}",
      }).success
    ).toBe(true);
  });

  test("optional parameters accept bounded values and reject oversized ones", () => {
    const schema = operationSchema(parseFields("maxResults:maxq nextToken:nextq"));
    expect(schema.safeParse({}).success).toBe(true);
    expect(schema.safeParse({ maxResults: 1, nextToken: "t" }).success).toBe(true);
    expect(schema.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(schema.safeParse({ maxResults: 501 }).success).toBe(false);
    expect(schema.safeParse({ maxResults: 1.5 }).success).toBe(false);
    expect(schema.safeParse({ nextToken: "" }).success).toBe(false);
  });

  test("enum fields reject values outside the documented set", () => {
    const schema = operationSchema(parseFields("resourceOwner:owner!"));
    expect(schema.safeParse({ resourceOwner: "SELF" }).success).toBe(true);
    expect(schema.safeParse({ resourceOwner: "OTHER-ACCOUNTS" }).success).toBe(true);
    expect(schema.safeParse({ resourceOwner: "EVERYONE" }).success).toBe(false);
  });

  test("an unknown field kind fails loudly instead of producing a loose schema", () => {
    expect(() => operationSchema(parseFields("x:mystery"))).toThrow(/Unknown field kind/);
  });

  test("every tool of the table carries a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(RAM_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ extra: 1 }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });
});
