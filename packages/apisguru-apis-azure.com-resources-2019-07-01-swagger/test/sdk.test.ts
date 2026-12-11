import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, fillPath, findEndpoint, pathParams } from "../src/client";
import { MCP_TOOLS, createMcpServer, schemaForPath, toolName } from "../src/mcp";

interface Seen {
  method: string;
  path: string;
  query: string;
  body: string;
  auth: string | null;
}

const seen: Seen[] = [];
let retryBudget = 1;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      seen.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        auth: request.headers.get("authorization"),
      });
      if (url.pathname === "/retry") {
        if (retryBudget > 0) {
          retryBudget -= 1;
          return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
        }
        return Response.json({ recovered: true });
      }
      if (url.pathname === "/boom") {
        return Response.json({ error: { code: "BadRequest", message: "nope" } }, { status: 400 });
      }
      if (url.pathname === "/malformed") {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return Response.json({ ok: true, path: url.pathname, query: url.search, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({
    baseUrl,
    headers: { Authorization: "Bearer test-token" },
    maxRetries: 2,
    baseDelayMs: 1,
  });
}

describe("sdk table", () => {
  test("SDK_ENDPOINTS covers the full table with unique operationIds", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("get", "/providers")?.operationId).toBe("Providers_ListAtTenantScope");
  });

  test("pathParams extracts placeholders in order", () => {
    expect(pathParams("/subscriptions/{subscriptionId}/tagNames/{tagName}")).toEqual(["subscriptionId", "tagName"]);
    expect(pathParams("/providers")).toEqual([]);
  });

  test("fillPath encodes values and rejects traversal", () => {
    expect(fillPath("/a/{b}", { b: "x y" })).toBe("/a/x%20y");
    expect(() => fillPath("/a/{b}", { b: "../etc" })).toThrow();
    expect(() => fillPath("/a/{b}", {})).toThrow();
  });
});

describe("sdk http", () => {
  test("call sends method, path, api-version and headers", async () => {
    const client = makeClient();
    const result = await client.call<{ ok: boolean }>("GET", "/subscriptions/{subscriptionId}/resourcegroups", {
      path: { subscriptionId: "sub-1" },
      query: { $top: 5 },
    });
    expect(result.ok).toBe(true);
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/subscriptions/sub-1/resourcegroups");
    expect(last?.query).toContain("api-version=2019-07-01");
    expect(last?.query).toContain("%24top=5");
    expect(last?.auth).toBe("Bearer test-token");
  });

  test("call serialises a JSON body for PUT", async () => {
    const client = makeClient();
    await client.call("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      path: { subscriptionId: "s", resourceGroupName: "rg" },
      body: { location: "eastus" },
    });
    const last = seen[seen.length - 1];
    expect(last?.method).toBe("PUT");
    expect(last?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("retries 429 with Retry-After then succeeds", async () => {
    const client = makeClient();
    const result = await client.call<{ recovered: boolean }>("GET", "/retry");
    expect(result.recovered).toBe(true);
    const hits = seen.filter((entry) => entry.path === "/retry");
    expect(hits.length).toBe(2);
  });

  test("throws ApiError on non-retryable status", async () => {
    const client = makeClient();
    const failure = client.call("GET", "/boom");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await failure.catch((error: ApiError) => {
      expect(error.status).toBe(400);
    });
  });

  test("returns raw text for malformed JSON success bodies", async () => {
    const client = makeClient();
    const text = await client.call<string>("GET", "/malformed");
    expect(text).toBe("{not json");
  });
});

describe("mcp tools", () => {
  test("MCP_TOOLS has one tool per endpoint with strict schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Tags_DeleteValue");
    expect(tool?.name).toBe("tags_delete_value");
    const valid = { subscriptionId: "s", tagName: "t", tagValue: "v" };
    expect(tool?.inputSchema.safeParse(valid).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ tagName: "t", tagValue: "v" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...valid, extra: 1 }).success).toBe(false);
  });

  test("schemaForPath generates required path fields plus query and body", () => {
    const schema = schemaForPath("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}");
    const parsed = schema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", query: { $top: 1 } });
    expect(parsed.success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
  });

  test("toolName converts operationIds to snake_case", () => {
    expect(toolName("Deployments_ListAtManagementGroupScope")).toBe("deployments_list_at_management_group_scope");
    expect(toolName("Resources_MoveResources")).toBe("resources_move_resources");
  });

  test("handler performs a real request and returns text content", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("tags_list", { subscriptionId: "sub-9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.content[0]?.text).toContain("/subscriptions/sub-9/tagNames");
    const last = seen[seen.length - 1];
    expect(last?.path).toBe("/subscriptions/sub-9/tagNames");
  });

  test("handler reports validation and API errors without throwing", async () => {
    const mcp = createMcpServer(makeClient());
    const invalid = await mcp.callTool("tags_list", {});
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("no_such_tool", {});
    expect(unknown.isError).toBe(true);
  });
});
