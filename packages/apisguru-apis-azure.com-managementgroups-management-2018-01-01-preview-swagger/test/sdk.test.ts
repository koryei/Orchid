import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagementGroupsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagementGroup,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function endpointKeys(entries: readonly { method: string; path: string }[]): string[] {
  return entries.map((entry) => `${entry.method} ${entry.path}`).sort();
}

const GROUP_ID = "20000000-0001-0000-0000-000000000000";
const SUBSCRIPTION = "728bcbe4-8d56-4510-86c2-4921b8beefbc";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(endpointKeys(SDK_ENDPOINTS)).toEqual(
      [
        "POST /providers/Microsoft.Management/checkNameAvailability",
        "POST /providers/Microsoft.Management/getEntities",
        "GET /providers/Microsoft.Management/managementGroups",
        "DELETE /providers/Microsoft.Management/managementGroups/{groupId}",
        "GET /providers/Microsoft.Management/managementGroups/{groupId}",
        "PATCH /providers/Microsoft.Management/managementGroups/{groupId}",
        "PUT /providers/Microsoft.Management/managementGroups/{groupId}",
        "DELETE /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
        "PUT /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
        "GET /providers/Microsoft.Management/operations",
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagementGroupsClient", () => {
  test("listManagementGroups targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: GROUP_ID, type: "/providers/Microsoft.Management/managementGroups" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagementGroupsClient({ fetch, token: "secret-token" });
    const result = await client.listManagementGroups();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Management/managementGroups");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getManagementGroup forwards $expand, $recurse, $filter and Cache-Control", async () => {
    const group: ManagementGroup = { id: GROUP_ID, name: GROUP_ID, type: "Microsoft.Management" };
    const { fetch, calls } = mockFetch(() => json(group));
    const client = createClient({ fetch });
    const result = await client.getManagementGroup(GROUP_ID, {
      expand: "children",
      recurse: true,
      filter: "children.childType ne Subscription",
      cacheControl: "no-cache",
    });
    expect(result).toEqual(group);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/providers/Microsoft.Management/managementGroups/${GROUP_ID}`);
    expect(url.searchParams.get("$expand")).toBe("children");
    expect(url.searchParams.get("$recurse")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("children.childType ne Subscription");
    expect(calls[0]?.headers.get("Cache-Control")).toBe("no-cache");
  });

  test("createOrUpdate and update send JSON bodies with PUT and PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP_ID }));
    const client = new ManagementGroupsClient({ fetch });
    await client.createOrUpdateManagementGroup(GROUP_ID, {
      body: { name: GROUP_ID, properties: { displayName: "Group 1" } },
    });
    await client.updateManagementGroup(GROUP_ID, {
      body: { displayName: "Renamed", parentId: "/providers/Microsoft.Management/managementGroups/root" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: GROUP_ID,
      properties: { displayName: "Group 1" },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      displayName: "Renamed",
      parentId: "/providers/Microsoft.Management/managementGroups/root",
    });
  });

  test("delete operations resolve on 204 and subscription association uses the nested path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.createManagementGroupSubscription(GROUP_ID, SUBSCRIPTION)).resolves.toBeUndefined();
    await expect(client.deleteManagementGroupSubscription(GROUP_ID, SUBSCRIPTION)).resolves.toBeUndefined();
    await expect(client.deleteManagementGroup(GROUP_ID)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${GROUP_ID}/subscriptions/${SUBSCRIPTION}`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${GROUP_ID}`
    );
  });

  test("checkNameAvailability posts the body and listEntities forwards $skiptoken and groupName", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ nameAvailable: false, reason: "AlreadyExists" }) : json({ value: [] })
    );
    const client = new ManagementGroupsClient({ fetch });
    const availability = await client.checkNameAvailability({
      name: GROUP_ID,
      type: "/providers/Microsoft.Management/managementGroups",
    });
    expect(availability.reason).toBe("AlreadyExists");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: GROUP_ID,
      type: "/providers/Microsoft.Management/managementGroups",
    });

    await client.listEntities({ skipToken: "tok", groupName: GROUP_ID });
    const url = new URL(calls[1]?.url ?? "");
    expect(calls[1]?.method).toBe("POST");
    expect(url.pathname).toBe("/providers/Microsoft.Management/getEntities");
    expect(url.searchParams.get("$skiptoken")).toBe("tok");
    expect(url.searchParams.get("groupName")).toBe(GROUP_ID);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const operations = { value: [{ name: "Microsoft.Management/managementGroups/read" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operations)
    );
    const client = new ManagementGroupsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(operations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { message: "down" } }, 503));
    const failing = new ManagementGroupsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ManagementGroupsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getManagementGroup("../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ManagementGroupsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ManagementGroupsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(endpointKeys(MCP_TOOLS)).toEqual(endpointKeys(SDK_ENDPOINTS));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ManagementGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("management_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new ManagementGroupsClient({ fetch }));
    const invalid = await server.callTool("management_groups_get", { groupId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("management_groups_get", { groupId: GROUP_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("management_groups_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GROUP_ID }));
    const server = createMcpServer(new ManagementGroupsClient({ fetch }));
    const result = await server.callTool("management_groups_create_or_update", {
      groupId: GROUP_ID,
      body: { name: GROUP_ID, properties: { displayName: "Group 1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: GROUP_ID,
      properties: { displayName: "Group 1" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
