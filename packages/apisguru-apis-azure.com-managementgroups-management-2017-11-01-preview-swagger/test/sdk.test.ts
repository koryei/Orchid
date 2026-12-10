import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
  id: "/providers/Microsoft.Management/managementGroups/group-1",
  name: "group-1",
  type: "/providers/Microsoft.Management/managementGroups",
  properties: { displayName: "Group 1", tenantId: "tenant-1" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.Management/managementGroups",
      "DELETE /providers/Microsoft.Management/managementGroups/{groupId}",
      "GET /providers/Microsoft.Management/managementGroups/{groupId}",
      "PATCH /providers/Microsoft.Management/managementGroups/{groupId}",
      "PUT /providers/Microsoft.Management/managementGroups/{groupId}",
      "DELETE /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      "PUT /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      "GET /providers/Microsoft.Management/operations",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listManagementGroups hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "group-1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listManagementGroups();
    expect(result.value).toEqual([{ name: "group-1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Management/managementGroups");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getManagementGroup forwards $expand and $recurse", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = createClient({ fetch });
    const group = await client.getManagementGroup("group-1", { expand: "children", recurse: true });
    expect(group).toEqual(GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Management/managementGroups/group-1");
    expect(url.searchParams.get("$expand")).toBe("children");
    expect(url.searchParams.get("$recurse")).toBe("true");
  });

  test("createOrUpdateManagementGroup sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.createOrUpdateManagementGroup("group-1", { displayName: "Group 1" });
    expect(result.name).toBe("group-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Group 1" });
  });

  test("updateManagementGroup uses PATCH and deleteManagementGroup tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(GROUP) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.updateManagementGroup("group-1", { displayName: "Renamed" })).resolves.toEqual(GROUP);
    await expect(client.deleteManagementGroup("group-1")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("subscription association uses PUT and DELETE on the nested path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.createManagementGroupSubscription("group-1", "sub-1");
    await client.deleteManagementGroupSubscription("group-1", "sub-1");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "PUT /providers/Microsoft.Management/managementGroups/group-1/subscriptions/sub-1",
      "DELETE /providers/Microsoft.Management/managementGroups/group-1/subscriptions/sub-1",
    ]);
  });

  test("listOperations returns the operation catalogue and sets Cache-Control", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Management/operations/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations({ cacheControl: "no-cache" });
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.headers.get("Cache-Control")).toBe("no-cache");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Management/operations");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getManagementGroup("group-1")).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listManagementGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects path traversal segments and cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    await expect(client.getManagementGroup("..")).rejects.toThrow("Invalid path segment");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(toolKeys).toHaveLength(sdkKeys.length);
    for (const key of sdkKeys) {
      expect(toolKeys).toContain(key);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_management_groups handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "group-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_management_groups");
    if (!tool) {
      throw new Error("list_management_groups tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"group-1"}]}');
  });

  test("get_management_group validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_management_group", { groupId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_management_group", { groupId: "group-1", expand: "children" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("mutation tools execute against the mock transport", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GROUP)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("create_or_update_management_group", {
      groupId: "group-1",
      displayName: "Group 1",
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("update_management_group", { groupId: "group-1", displayName: "Group 2" });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("delete_management_group", { groupId: "group-1" });
    expect(deleted.isError).toBeUndefined();
    const added = await server.callTool("add_subscription_to_management_group", {
      groupId: "group-1",
      subscriptionId: "sub-1",
    });
    expect(added.isError).toBeUndefined();
    const removed = await server.callTool("remove_subscription_from_management_group", {
      groupId: "group-1",
      subscriptionId: "sub-1",
    });
    expect(removed.isError).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH", "DELETE", "PUT", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
