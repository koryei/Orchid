import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagementGroupsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const GROUP_ID = "20000000-0001-0000-0000-000000000000";
const SUBSCRIPTION_ID = "728bcbe4-8d56-4510-86c2-4921b8beefbc";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /providers/Microsoft.Management/checkNameAvailability",
      "POST /providers/Microsoft.Management/getEntities",
      "GET /providers/Microsoft.Management/managementGroups",
      "DELETE /providers/Microsoft.Management/managementGroups/{groupId}",
      "GET /providers/Microsoft.Management/managementGroups/{groupId}",
      "PATCH /providers/Microsoft.Management/managementGroups/{groupId}",
      "PUT /providers/Microsoft.Management/managementGroups/{groupId}",
      "GET /providers/Microsoft.Management/managementGroups/{groupId}/descendants",
      "DELETE /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      "PUT /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      "GET /providers/Microsoft.Management/operations",
      "POST /providers/Microsoft.Management/startTenantBackfill",
      "POST /providers/Microsoft.Management/tenantBackfillStatus",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagementGroupsClient", () => {
  test("listOperations targets the management host with api-version and auth", async () => {
    const payload = { value: [{ name: "Microsoft.Management/managementGroups/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagementGroupsClient({ fetch, token: "secret-token" });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Management/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getEntities forwards paging, search, view and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], count: 0 }));
    const client = createClient({ fetch });
    await client.getEntities({
      skipToken: "tok",
      skip: 5,
      top: 10,
      select: "Name,DisplayName",
      search: "AllowedParents",
      filter: "name eq 'group'",
      view: "GroupsOnly",
      groupName: "group",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("$skiptoken")).toBe("tok");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$select")).toBe("Name,DisplayName");
    expect(url.searchParams.get("$search")).toBe("AllowedParents");
    expect(url.searchParams.get("$filter")).toBe("name eq 'group'");
    expect(url.searchParams.get("$view")).toBe("GroupsOnly");
    expect(url.searchParams.get("groupName")).toBe("group");
    expect(calls[0]?.headers.get("Cache-Control")).toBe("no-cache");
  });

  test("getManagementGroup fills the path and forwards expand/recurse/filter", async () => {
    const group = {
      id: `/providers/Microsoft.Management/managementGroups/${GROUP_ID}`,
      name: GROUP_ID,
    };
    const { fetch, calls } = mockFetch(() => json(group));
    const client = new ManagementGroupsClient({ fetch });
    await expect(
      client.getManagementGroup(GROUP_ID, {
        expand: "children",
        recurse: true,
        filter: "childType ne Subscription",
      })
    ).resolves.toEqual(group);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/providers/Microsoft.Management/managementGroups/${GROUP_ID}`);
    expect(url.searchParams.get("$expand")).toBe("children");
    expect(url.searchParams.get("$recurse")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("childType ne Subscription");
  });

  test("createOrUpdateManagementGroup sends a JSON body and the async variant exposes 202 headers", async () => {
    const body = { name: GROUP_ID, properties: { displayName: "Group 1" } };
    const created = {
      id: `/providers/Microsoft.Management/managementGroups/${GROUP_ID}`,
      name: GROUP_ID,
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(created)
        : json({ name: GROUP_ID, status: "NotStarted" }, 202, {
            "Azure-AsyncOperation": "https://management.azure.com/async/1",
            Location: "https://management.azure.com/location/1",
          })
    );
    const client = createClient({ fetch });
    await expect(client.createOrUpdateManagementGroup(GROUP_ID, body)).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const accepted = await client.createOrUpdateManagementGroupAsync(GROUP_ID, body);
    expect(accepted.status).toBe(202);
    expect(accepted.azureAsyncOperation).toBe("https://management.azure.com/async/1");
    expect(accepted.location).toBe("https://management.azure.com/location/1");
    expect(accepted.body?.status).toBe("NotStarted");
  });

  test("deleteManagementGroup reports the accepted operation while subscription calls resolve on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ id: "op", status: "NotStarted" }, 202, {
            Location: "https://management.azure.com/loc",
          })
        : new Response(null, { status: 204 })
    );
    const client = new ManagementGroupsClient({ fetch });
    const deletion = await client.deleteManagementGroup(GROUP_ID);
    expect(deletion.status).toBe(202);
    expect(deletion.location).toBe("https://management.azure.com/loc");
    expect(deletion.body?.id).toBe("op");
    await expect(client.addSubscription(GROUP_ID, SUBSCRIPTION_ID)).resolves.toBeUndefined();
    await expect(client.removeSubscription(GROUP_ID, SUBSCRIPTION_ID)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${GROUP_ID}/subscriptions/${SUBSCRIPTION_ID}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ManagementGroupsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listManagementGroups()).resolves.toEqual({ value: [] });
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
    await expect(traversal.getManagementGroup("..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getManagementGroup("")).rejects.toThrow("Missing path parameter: groupId");

    const malformed = new ManagementGroupsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new ManagementGroupsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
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
    const invalid = await server.callTool("management_groups_get", {
      groupId: "",
      expand: "children",
    });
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
    expect(server.listTools()).toHaveLength(13);
  });
});
