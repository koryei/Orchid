import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityResult,
  type DescendantListResult,
  type FetchLike,
  type ManagementGroup,
  type TenantBackfillStatusResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const GROUP: ManagementGroup = {
  id: "/providers/Microsoft.Management/managementGroups/Group1",
  name: "Group1",
  type: "/providers/Microsoft.Management/managementGroups",
  properties: {
    displayName: "Group 1",
    tenantId: "20000000-0000-0000-0000-000000000000",
    details: { parent: { id: "/providers/Microsoft.Management/managementGroups/Root" }, version: 1 },
  },
};

const DESCENDANTS: DescendantListResult = {
  value: [
    {
      id: "/subscriptions/20000000-0004-0000-0000-000000000000",
      name: "20000000-0004-0000-0000-000000000000",
      type: "/subscriptions",
      properties: {
        displayName: "Subscription 4",
        parent: { id: "/providers/Microsoft.Management/managementGroups/Group1" },
      },
    },
  ],
};

const BACKFILL: TenantBackfillStatusResult = {
  status: "Started",
  tenantId: "20000000-0000-0000-0000-000000000000",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual([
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkNameAvailability posts JSON to the check path with api-version", async () => {
    const payload: CheckNameAvailabilityResult = {
      message: "name taken",
      nameAvailable: false,
      reason: "AlreadyExists",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.checkNameAvailability({
      name: "Group1",
      type: "/providers/Microsoft.Management/managementGroups",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Management/checkNameAvailability");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "Group1",
      type: "/providers/Microsoft.Management/managementGroups",
    });
  });

  test("entitiesList sends every query parameter and skips undefined ones", async () => {
    const payload = {
      count: 1,
      value: [{ name: "Group1", type: "/providers/Microsoft.Management/managementGroups" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.entitiesList({
      top: 5,
      skip: 0,
      view: "FullHierarchy",
      search: "AllowedParents",
      filter: "name eq 'Group1'",
      select: "Name,DisplayName",
      groupName: "Group1",
      skiptoken: "token-1",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/providers/Microsoft.Management/getEntities");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(url.searchParams.get("$view")).toBe("FullHierarchy");
    expect(url.searchParams.get("$search")).toBe("AllowedParents");
    expect(url.searchParams.get("$filter")).toBe("name eq 'Group1'");
    expect(url.searchParams.get("$select")).toBe("Name,DisplayName");
    expect(url.searchParams.get("groupName")).toBe("Group1");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
  });

  test("managementGroupsGet interpolates and encodes the group id", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch });
    const result = await client.managementGroupsGet({
      groupId: "Group 1/x",
      expand: "children",
      recurse: true,
      filter: "children.childType ne Subscription",
    });
    expect(result).toEqual(GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/providers/Microsoft.Management/managementGroups/Group%201%2Fx");
    expect(url.searchParams.get("$expand")).toBe("children");
    expect(url.searchParams.get("$recurse")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("children.childType ne Subscription");
  });

  test("managementGroupsCreateOrUpdate issues PUT with the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.managementGroupsCreateOrUpdate(
      { groupId: "Group1" },
      { name: "Group1", properties: { displayName: "Group 1" } }
    );
    expect(result.name).toBe("Group1");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "Group1",
      properties: { displayName: "Group 1" },
    });
  });

  test("managementGroupsUpdate issues PATCH and managementGroupsDelete tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(GROUP) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const patched = await client.managementGroupsUpdate(
      { groupId: "Group1" },
      { displayName: "Renamed", parentId: "/providers/Microsoft.Management/managementGroups/Root" }
    );
    expect(patched).toEqual(GROUP);
    const deleted = await client.managementGroupsDelete({ groupId: "Group1" });
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("descendants and subscription association paths are correct", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(DESCENDANTS) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const descendants = await client.managementGroupsGetDescendants({ groupId: "Group1", top: 10 });
    expect(descendants).toEqual(DESCENDANTS);
    await client.managementGroupSubscriptionsCreate({ groupId: "Group1", subscriptionId: "sub-1" });
    await client.managementGroupSubscriptionsDelete({ groupId: "Group1", subscriptionId: "sub-1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/Group1/descendants"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/Group1/subscriptions/sub-1"
    );
  });

  test("operationsList and tenant backfill endpoints use their documented paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "op" }] }) : json(BACKFILL)
    );
    const client = new OrchidClient({ fetch });
    await client.operationsList();
    const started = await client.startTenantBackfill();
    const status = await client.tenantBackfillStatus();
    expect(started).toEqual(BACKFILL);
    expect(status).toEqual(BACKFILL);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Management/operations");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/startTenantBackfill"
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/tenantBackfillStatus"
    );
    expect(calls[1]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.managementGroupsGet({ groupId: "Group1" })).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.managementGroupsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.Management/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    await expect(client.managementGroupsGet({ groupId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(
      client.managementGroupSubscriptionsCreate({ groupId: "Group1", subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("refuses CRLF header injection in the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1", maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("management_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "management_groups_get");
    if (!tool) {
      throw new Error("management_groups_get tool missing");
    }
    const result = await tool.handler({ groupId: "Group1", expand: "children" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GROUP));
    expect(calls[0]?.method).toBe("GET");
  });

  test("management_groups_create_or_update forwards displayName and parentId", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "management_groups_create_or_update");
    if (!tool) {
      throw new Error("management_groups_create_or_update tool missing");
    }
    const result = await tool.handler({
      groupId: "Group1",
      displayName: "Group 1",
      parentId: "/providers/Microsoft.Management/managementGroups/Root",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "Group1",
      properties: {
        displayName: "Group 1",
        details: { parent: { id: "/providers/Microsoft.Management/managementGroups/Root" } },
      },
    });
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("management_groups_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("management_groups_get", { groupId: "Group1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("check_name_availability returns serialized data and unknown tools error", async () => {
    const payload: CheckNameAvailabilityResult = { nameAvailable: true };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("check_name_availability", { name: "Group1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("subscription delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "management_group_subscriptions_delete");
    if (!tool) {
      throw new Error("management_group_subscriptions_delete tool missing");
    }
    const result = await tool.handler({ groupId: "Group1", subscriptionId: "sub-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
