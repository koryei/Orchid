import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, ValidationError, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools, parseParams } from "../src/mcp";
import { OPS } from "../src/mcp-ops";

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  urls: string[];
} {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url.toString());
    return handler(url, init);
  };
  return { fetch: fetchImpl, urls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("operation table", () => {
  test("every row has a unique tool name and a method plus path", () => {
    const names = OPS.map((row) => row.name);
    expect(new Set(names).size).toBe(names.length);
    for (const row of OPS) {
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(row.method);
      expect(row.path.startsWith("/")).toBe(true);
      expect(row.description.length).toBeGreaterThan(0);
    }
  });

  test("parseParams splits scopes, kinds and enum values", () => {
    const rows = parseParams("p:day,e,Series period,day,month|q:limit,i?,Max results|q:flag,b,Default off?");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual(["p:day", "e", "Series period", "day", "month"]);
    expect(rows[1]?.[0]).toBe("q:limit");
    expect(rows[1]?.[1]).toBe("i?");
    expect(rows[2]?.[2]).toBe("Default off?");
  });

  test("an empty spec produces no parameter rows", () => {
    expect(parseParams("")).toEqual([]);
  });
});

describe("generated Zod schemas", () => {
  const tool = (name: string): (typeof MCP_TOOLS)[number] => {
    const found = MCP_TOOLS.find((entry) => entry.name === name);
    if (!found) {
      throw new Error(`tool missing: ${name}`);
    }
    return found;
  };

  test("path parameters are required and typed", () => {
    const schema = tool("get_user").inputSchema;
    expect(schema.safeParse({ path: {} }).success).toBe(false);
    expect(schema.safeParse({ path: { userId: "u1" } }).success).toBe(true);
    expect(schema.safeParse({ path: { userId: 5 } }).success).toBe(false);
  });

  test("integer, boolean and enum query parameters keep their types", () => {
    const paging = tool("list_apps").inputSchema;
    expect(paging.safeParse({ query: { limit: 5 } }).success).toBe(true);
    expect(paging.safeParse({ query: { limit: "5" } }).success).toBe(false);
    expect(paging.safeParse({ query: { isOwner: true } }).success).toBe(true);
    expect(paging.safeParse({ query: { isOwner: "yes" } }).success).toBe(false);

    const status = tool("set_app_version_status").inputSchema;
    expect(status.safeParse({ path: { appId: "a1", version: 2 }, query: { status: "approved" } }).success).toBe(true);
    expect(status.safeParse({ path: { appId: "a1", version: 2 }, query: { status: "bogus" } }).success).toBe(false);

    const series = tool("get_stats_series").inputSchema;
    expect(series.safeParse({ path: { period: "day", fields: "views" } }).success).toBe(true);
    expect(series.safeParse({ path: { period: "year", fields: "views" } }).success).toBe(false);
  });

  test("optional parameters may be omitted but unknown keys are rejected", () => {
    const schema = tool("list_users").inputSchema;
    expect(schema.safeParse({}).success).toBe(true);
    expect(schema.safeParse({ query: { pageNumber: 2 } }).success).toBe(true);
    expect(schema.safeParse({ query: { nope: 1 } }).success).toBe(false);
    expect(schema.safeParse({ path: { extra: "x" } }).success).toBe(false);
  });

  test("empty string is rejected for required string parameters", () => {
    const schema = tool("get_user").inputSchema;
    expect(schema.safeParse({ path: { userId: "" } }).success).toBe(false);
  });
});

describe("table-driven dispatch", () => {
  test("a row without parameters calls the client with no query string", async () => {
    const { fetch, urls } = mockFetch(() => json({ marketplaceId: "m1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const market = tools.find((entry) => entry.name === "get_market");
    if (!market) {
      throw new Error("get_market tool missing");
    }
    const result = await market.handler({});
    expect(result.isError).toBeUndefined();
    expect(urls[0]).toBe("https://market.openchannel.io/v2/markets/this");
  });

  test("path and query parameters both reach the URL", async () => {
    const { fetch, urls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "patch_user");
    if (!tool) {
      throw new Error("patch_user tool missing");
    }
    await tool.handler({ path: { userId: "u9" }, query: { email: "a@b.test" } });
    const url = new URL(urls[0] ?? "");
    expect(url.pathname).toBe("/v2/users/u9");
    expect(url.searchParams.get("email")).toBe("a@b.test");
  });

  test("a rejected path parameter is reported as a tool error", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_app");
    if (!tool) {
      throw new Error("get_app tool missing");
    }
    const result = await tool.handler({ path: { appId: "../admin" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Path traversal");
    expect(urls).toHaveLength(0);
  });

  test("an upload from a URL forwards its query parameters", async () => {
    const { fetch, urls } = mockFetch(() => json({ fileId: "f2" }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "upload_file_from_url"
    );
    if (!tool) {
      throw new Error("upload_file_from_url tool missing");
    }
    const result = await tool.handler({ query: { url: "https://cdn.test/a.png", isPrivate: true } });
    expect(result.isError).toBeUndefined();
    const url = new URL(urls[0] ?? "");
    expect(url.pathname).toBe("/v2/files/url");
    expect(url.searchParams.get("isPrivate")).toBe("true");
  });
});

describe("error surfacing", () => {
  test("a non-2xx response keeps status, body and the operation in the message", async () => {
    const { fetch } = mockFetch(() => json({ message: "gone" }, 404));
    const client = createClient({ fetch, maxRetries: 0 });
    const error = await client.call("GET", "/users/{userId}", { userId: "u1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "gone" });
      expect(error.message).toContain("GET /users/{userId}");
    }
  });

  test("a rejected path parameter surfaces as a ValidationError promise rejection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const error = await client.call("GET", "/users/{userId}", { userId: "a\\b" }).catch((err: unknown) => err);
    expect(error instanceof ValidationError).toBe(true);
  });

  test("an empty path parameter is rejected", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.call("GET", "/users/{userId}", { userId: "" })).toThrow("Missing path parameter");
  });
});
