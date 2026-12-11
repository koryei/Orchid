import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiManagementError,
  ApiManagementGroupsClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  auth: string | null;
  ifMatch: string | null;
  body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: Recorded[] = [];
let script: Array<{ status: number; payload: unknown; headers?: Record<string, string> }> = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const text = await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        auth: request.headers.get("authorization"),
        ifMatch: request.headers.get("if-match"),
        body: text,
      });
      const next = script.shift() ?? { status: 200, payload: { value: [] } };
      return new Response(JSON.stringify(next.payload), {
        status: next.status,
        headers: { "Content-Type": "application/json", ...(next.headers ?? {}) },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(extra: { maxRetries?: number; baseDelayMs?: number } = {}): ApiManagementGroupsClient {
  return new ApiManagementGroupsClient({
    baseUrl,
    subscriptionId: "sub-1",
    token: "test-token",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1";

describe("ApiManagementGroupsClient", () => {
  test("listGroups issues an authenticated GET with api-version and OData query", async () => {
    recorded.length = 0;
    script = [{ status: 200, payload: { value: [{ name: "g-1" }], count: 1 } }];
    const client = makeClient();
    const result = await client.listGroups("rg-1", "svc-1", { filter: "name eq 'admins'", top: 5 });
    expect(result.count).toBe(1);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/groups`);
    expect(recorded[0]?.query.get("api-version")).toBe("2023-05-01-preview");
    expect(recorded[0]?.query.get("$filter")).toBe("name eq 'admins'");
    expect(recorded[0]?.query.get("$top")).toBe("5");
    expect(recorded[0]?.auth).toBe("Bearer test-token");
  });

  test("getGroup interpolates the group id into the path", async () => {
    recorded.length = 0;
    script = [{ status: 200, payload: { name: "developers", properties: { displayName: "Developers" } } }];
    const client = makeClient();
    const group = await client.getGroup("rg-1", "svc-1", "2");
    expect(group.properties?.displayName).toBe("Developers");
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/groups/2`);
  });

  test("getGroupEntityTag performs a HEAD request", async () => {
    recorded.length = 0;
    script = [{ status: 204, payload: {} }];
    const client = makeClient();
    await expect(client.getGroupEntityTag("rg-1", "svc-1", "1")).resolves.toBeUndefined();
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/groups/1`);
  });

  test("createOrUpdateGroup sends a JSON body and an If-Match header", async () => {
    recorded.length = 0;
    script = [{ status: 201, payload: { name: "partner", properties: { displayName: "Partner" } } }];
    const client = makeClient();
    const created = await client.createOrUpdateGroup(
      "rg-1",
      "svc-1",
      "partner",
      { properties: { displayName: "Partner", description: "External partner" } },
      "W/\"etag-1\""
    );
    expect(created.name).toBe("partner");
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.ifMatch).toBe("W/\"etag-1\"");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Partner", description: "External partner" },
    });
  });

  test("updateGroup requires If-Match and patches the group", async () => {
    recorded.length = 0;
    script = [{ status: 200, payload: { name: "partner", properties: { displayName: "Renamed" } } }];
    const client = makeClient();
    const updated = await client.updateGroup(
      "rg-1",
      "svc-1",
      "partner",
      { properties: { displayName: "Renamed" } },
      "W/\"etag-2\""
    );
    expect(updated.properties?.displayName).toBe("Renamed");
    expect(recorded[0]?.method).toBe("PATCH");
    expect(recorded[0]?.ifMatch).toBe("W/\"etag-2\"");
  });

  test("deleteGroup accepts a 204 No Content response", async () => {
    recorded.length = 0;
    script = [{ status: 204, payload: {} }];
    const client = makeClient();
    await expect(client.deleteGroup("rg-1", "svc-1", "partner", "W/\"etag-3\"")).resolves.toBeUndefined();
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/groups/partner`);
  });

  test("group user operations hit list, check, add and remove paths", async () => {
    recorded.length = 0;
    script = [
      { status: 200, payload: { value: [{ name: "u-1" }] } },
      { status: 204, payload: {} },
      { status: 201, payload: { name: "u-1" } },
      { status: 200, payload: {} },
    ];
    const client = makeClient();
    await client.listGroupUsers("rg-1", "svc-1", "2");
    await client.checkGroupUserExists("rg-1", "svc-1", "2", "u-1");
    await client.addGroupUser("rg-1", "svc-1", "2", "u-1");
    await client.removeGroupUser("rg-1", "svc-1", "2", "u-1");
    expect(recorded.map((call) => call.method)).toEqual(["GET", "HEAD", "PUT", "DELETE"]);
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/groups/2/users`);
    expect(recorded[1]?.path).toBe(`${SERVICE_PATH}/groups/2/users/u-1`);
    expect(recorded[3]?.path).toBe(`${SERVICE_PATH}/groups/2/users/u-1`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    recorded.length = 0;
    script = [
      { status: 503, payload: { message: "unavailable" } },
      { status: 200, payload: { value: [] } },
    ];
    const client = makeClient({ maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listGroups("rg-1", "svc-1");
    expect(result.value).toEqual([]);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status and body", async () => {
    recorded.length = 0;
    script = [{ status: 404, payload: { code: "NotFound", message: "Group not found", statusCode: 404 } }];
    const client = makeClient();
    const err = await client.getGroup("rg-1", "svc-1", "missing").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Group not found");
  });

  test("requires a subscription id before issuing a request", () => {
    const client = new ApiManagementGroupsClient({ baseUrl, token: "t" });
    expect(() => client.listGroups("rg-1", "svc-1")).toThrow("subscriptionId is required");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", "/groups/{groupId}", { groupId: "my group" }, { top: 1 });
    expect(url).toBe("https://management.azure.com/groups/my%20group?top=1");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/groups/{groupId}", { groupId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/groups")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/groups/{groupId}")).toThrow(
      "Missing required path parameter: groupId"
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("list_groups handler reaches the SDK client", async () => {
    recorded.length = 0;
    script = [{ status: 200, payload: { value: [{ name: "g-1" }] } }];
    const client = makeClient();
    const result = await callMcpTool("list_groups", { resourceGroupName: "rg-1", serviceName: "svc-1" }, client);
    expect(result).toEqual({ value: [{ name: "g-1" }] });
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/groups`);
  });

  test("create_or_update_group handler validates and forwards the body", async () => {
    recorded.length = 0;
    script = [{ status: 201, payload: { name: "new-group" } }];
    const client = makeClient();
    const result = await callMcpTool(
      "create_or_update_group",
      {
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        groupId: "new-group",
        body: { properties: { displayName: "New Group", type: "custom" } },
      },
      client
    );
    expect(result).toEqual({ name: "new-group" });
    expect(recorded[0]?.method).toBe("PUT");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "New Group", type: "custom" },
    });
  });

  test("remove_group_user handler interpolates both path parameters", async () => {
    recorded.length = 0;
    script = [{ status: 204, payload: {} }];
    const client = makeClient();
    await callMcpTool(
      "remove_group_user",
      { resourceGroupName: "rg-1", serviceName: "svc-1", groupId: "2", userId: "u-9" },
      client
    );
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.path).toBe(`${SERVICE_PATH}/groups/2/users/u-9`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_group");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1", groupId: "1", extra: 1 }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1", groupId: "1" }).success
    ).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const client = makeClient();
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
