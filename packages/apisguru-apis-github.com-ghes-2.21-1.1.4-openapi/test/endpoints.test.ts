import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, buildInputSchema, pathParamNames } from "../src/mcp";

const ANY_PATH = "/repos/{owner}/{repo}";

function mockFetch(body: unknown, status = 200): FetchLike {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
}

describe("endpoint manifest", () => {
  test("is non-empty and well-formed", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("endpoint lookup is case-insensitive on the method", () => {
    const client = new OrchidClient({ fetch: mockFetch({}) });
    expect(client.endpoint("get", "/meta")?.method).toBe("GET");
    expect(client.endpoint("GET", "/definitely-not-a-path")).toBeUndefined();
    expect(client.endpoints()).toBe(SDK_ENDPOINTS);
  });
});

describe("path parameter schemas", () => {
  test("every placeholder is a required field of the strict schema", () => {
    const names = pathParamNames(ANY_PATH);
    expect(names).toEqual(["owner", "repo"]);
    const schema = buildInputSchema(ANY_PATH);
    expect(schema.safeParse({ owner: "o" }).success).toBe(false);
    expect(schema.safeParse({ owner: "o", repo: "r" }).success).toBe(true);
    expect(schema.safeParse({ owner: "o", repo: "r", extra: 1 }).success).toBe(false);
    expect(schema.safeParse({ owner: 1, repo: 2 }).success).toBe(true);
  });

  test("query, headers and body are accepted as optional fields", () => {
    const schema = buildInputSchema("/meta");
    expect(schema.safeParse({}).success).toBe(true);
    const parsed = schema.safeParse({
      query: { per_page: 10, draft: true, none: null, label: "bug" },
      headers: { Accept: "application/vnd.github.v3+json" },
      body: { title: "x" },
    });
    expect(parsed.success).toBe(true);
  });
});

describe("MCP server surface", () => {
  test("tool catalogue mirrors the endpoint manifest", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.tools.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.listTools().length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.name).toContain("ghes-2.21");
    expect(MCP_SERVER.version).toBe("0.0.1");
  });

  test("each tool carries an executable handler and a Zod schema", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description).toContain(tool.path);
    }
  });
});
