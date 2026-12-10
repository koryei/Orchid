import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RoleAssignmentsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RoleAssignment,
  type RoleAssignmentListResult,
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

const ASSIGNMENT: RoleAssignment = {
  id: "/subscriptions/sub/resourcegroups/rgname/providers/Microsoft.Authorization/roleAssignments/roleassignmentId",
  name: "roleassignmentId",
  type: "Microsoft.Authorization/roleAssignments",
  properties: {
    canDelegate: false,
    principalId: "Pid",
    principalType: "User",
    roleDefinitionId: "/subscriptions/sub/providers/Microsoft.Authorization/roleDefinitions/roledefinitionId",
    scope: "/subscriptions/sub/resourcegroups/rgname",
  },
};

const LIST: RoleAssignmentListResult = { value: [ASSIGNMENT], nextLink: undefined };

const CREATE_BODY = {
  properties: {
    roleDefinitionId: "/subscriptions/sub/providers/Microsoft.Authorization/roleDefinitions/roledefinitionId",
    principalId: "Pid",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with the exact spec paths", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
      "DELETE /{roleId}",
      "GET /{roleId}",
      "PUT /{roleId}",
      "GET /{scope}/providers/Microsoft.Authorization/roleAssignments",
      "DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      "GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      "PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("RoleAssignmentsClient", () => {
  test("list hits the subscription path with api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new RoleAssignmentsClient({ fetch });
    const result = await client.list({ subscriptionId: "sub", filter: "atScope()" });
    expect(result).toEqual(LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listForResourceGroup encodes the resource group name", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = createClient({ fetch });
    await client.listForResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg name" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20name/providers/Microsoft.Authorization/roleAssignments"
    );
  });

  test("listForResource preserves skip-encoded path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new RoleAssignmentsClient({ fetch });
    await client.listForResource({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/myvm",
      resourceType: "extensions/myext",
      resourceName: "name",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg/providers/Microsoft.Compute/" +
        "virtualMachines/myvm/extensions/myext/name/providers/Microsoft.Authorization/roleAssignments"
    );
  });

  test("getById sends GET on the role id path with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new RoleAssignmentsClient({ fetch, accessToken: "token-value" });
    const result = await client.getById({
      roleId: "/subscriptions/sub/resourcegroups/rg/providers/Microsoft.Authorization/roleAssignments/abc",
    });
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg/providers/Microsoft.Authorization/roleAssignments/abc"
    );
  });

  test("create issues PUT with a JSON body and returns 201 payload", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new RoleAssignmentsClient({ fetch });
    const result = await client.create({
      scope: "/subscriptions/sub",
      roleAssignmentName: "abc",
      body: CREATE_BODY,
    });
    expect(result.name).toBe("roleassignmentId");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("createById issues PUT on the role id path", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new RoleAssignmentsClient({ fetch });
    await client.createById({ roleId: "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/abc", body: CREATE_BODY });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/abc"
    );
  });

  test("delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new RoleAssignmentsClient({ fetch });
    const result = await client.delete({ scope: "/subscriptions/sub", roleAssignmentName: "abc" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listForScope and deleteById reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(LIST) : new Response(null, { status: 204 })
    );
    const client = new RoleAssignmentsClient({ fetch });
    await client.listForScope({ scope: "/subscriptions/sub/resourceGroups/rg" });
    await client.deleteById({ roleId: "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/abc" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Authorization/roleAssignments"
    );
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASSIGNMENT)
    );
    const client = new RoleAssignmentsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ scope: "/subscriptions/sub", roleAssignmentName: "abc" })
    ).resolves.toEqual(ASSIGNMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new RoleAssignmentsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new RoleAssignmentsClient({ fetch, maxRetries: 3 });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RoleAssignmentsClient({ fetch, maxRetries: 0 });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, missing params and traversal", () => {
    const client = new RoleAssignmentsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
    expect(() => client.list({ subscriptionId: "" })).toThrow("Missing required path parameter");
    expect(() =>
      client.get({ scope: "/subscriptions/../admin", roleAssignmentName: "abc" })
    ).toThrow("Unsafe path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RoleAssignmentsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}");
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("role_assignments_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST));
    const tools = createMcpTools(new RoleAssignmentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "role_assignments_list");
    if (!tool) {
      throw new Error("role_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST));
  });

  test("role_assignments_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new RoleAssignmentsClient({ fetch }));
    const invalid = await server.callTool("role_assignments_get", { scope: "/subscriptions/sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("role_assignments_get", {
      scope: "/subscriptions/sub",
      roleAssignmentName: "abc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("role_assignments_create forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const server = createMcpServer(new RoleAssignmentsClient({ fetch }));
    const ok = await server.callTool("role_assignments_create", {
      scope: "/subscriptions/sub",
      roleAssignmentName: "abc",
      body: CREATE_BODY,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ASSIGNMENT));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("role_assignments_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new RoleAssignmentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "role_assignments_delete");
    if (!tool) {
      throw new Error("role_assignments_delete tool missing");
    }
    const result = await tool.handler({ scope: "/subscriptions/sub", roleAssignmentName: "abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
