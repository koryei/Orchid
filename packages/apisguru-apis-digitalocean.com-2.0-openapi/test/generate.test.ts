import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, expandPath, findEndpoint } from "../src/client";
import { createMcpServer, operationSchema } from "../src/mcp";
import { OPERATIONS } from "../src/operations";

describe("manifest helpers", () => {
  test("findEndpoint resolves documented operations only", () => {
    expect(findEndpoint("get", "/v2/account")?.operationId).toBe("account_get");
    expect(findEndpoint("POST", "/v2/vpcs")?.operationId).toBe("vpcs_create");
    expect(findEndpoint("GET", "/v2/not-a-real-path")).toBeUndefined();
  });

  test("expandPath substitutes every placeholder and rejects missing values", () => {
    expect(expandPath("/v2/registry/{registry_name}/{repository_name}", { registry_name: "r", repository_name: "s" })).toBe(
      "/v2/registry/r/s"
    );
    expect(() => expandPath("/v2/tags/{tag_id}", {})).toThrow("Missing path parameter: tag_id");
  });

  test("createClient returns a configured client", () => {
    const client = createClient({ baseUrl: "https://example.test" });
    expect(client).toBeInstanceOf(OrchidClient);
    expect(client.baseUrl).toBe("https://example.test");
    expect(client.endpoint("DELETE", "/v2/tags/{tag_id}")?.operationId).toBe("tags_delete");
  });

  test("operation schema is strict and marks required parameters", () => {
    const operation = OPERATIONS.find((entry) => entry.operationId === "tags_get");
    if (!operation) throw new Error("tags_get missing");
    const schema = operationSchema(operation);
    expect(schema.safeParse({ tag_id: "x" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ tag_id: "x", extra: 1 }).success).toBe(false);
  });

  test("mcp server advertises its identity and full tool list", () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => new Response("{}") }));
    expect(server.name).toBe("apisguru-apis-digitalocean.com-2.0-openapi");
    expect(server.version).toBe("2.0.0");
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
