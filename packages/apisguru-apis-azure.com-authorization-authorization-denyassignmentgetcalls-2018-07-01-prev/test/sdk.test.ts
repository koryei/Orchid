import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DenyAssignment,
  type DenyAssignmentListResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const DENY_ASSIGNMENT: DenyAssignment = {
  id: "/subscriptions/sub/resourcegroups/rgname/providers/Microsoft.Authorization/denyAssignments/daId",
  name: "daId",
  properties: {
    denyAssignmentName: "Deny assignment name",
    description: "Deny assignment description",
    doNotApplyToChildScopes: false,
    excludePrincipals: [{ id: "principalId2", type: "principalType2" }],
    isSystemProtected: true,
    permissions: [{ actions: ["action"], dataActions: [], notActions: [], notDataActions: [] }],
    principals: [{ id: "principalId1", type: "principalType1" }],
    scope: "/subscriptions/sub/resourcegroups/rgname",
  },
  type: "Microsoft.Authorization/denyAssignments",
};

const LIST_RESULT: DenyAssignmentListResult = {
  value: [DENY_ASSIGNMENT],
  nextLink: "https://management.azure.com/subscriptions/sub/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/denyAssignments",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/denyAssignments",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/denyAssignments",
      "GET /{denyAssignmentId}",
      "GET /{scope}/providers/Microsoft.Authorization/denyAssignments",
      "GET /{scope}/providers/Microsoft.Authorization/denyAssignments/{denyAssignmentId}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("denyAssignmentsList hits the subscription collection with api-version and filter", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.denyAssignmentsList({
      subscriptionId: "sub",
      filter: "atScope()",
    });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Authorization/denyAssignments");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01-preview");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("denyAssignmentsListForResourceGroup interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.denyAssignmentsListForResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "my group",
    });
    expect(result).toEqual(LIST_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/my%20group/providers/Microsoft.Authorization/denyAssignments"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01-preview");
  });

  test("denyAssignmentsListForResource keeps slash-delimited raw path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    await client.denyAssignmentsListForResource({
      subscriptionId: "sub",
      resourceGroupName: "rgname",
      resourceProviderNamespace: "Microsoft.Storage",
      parentResourcePath: "parentResourcePath",
      resourceType: "storageAccounts",
      resourceName: "account name",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourcegroups/rgname/providers/Microsoft.Storage/parentResourcePath/storageAccounts/account%20name/providers/Microsoft.Authorization/denyAssignments"
    );
  });

  test("denyAssignmentsGetById sends the bearer token and preserves the id path", async () => {
    const { fetch, calls } = mockFetch(() => json(DENY_ASSIGNMENT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.denyAssignmentsGetById({
      denyAssignmentId: "subscriptions/subId/resourcegroups/rgname/providers/Microsoft.Authorization/denyAssignments/daId",
    });
    expect(result).toEqual(DENY_ASSIGNMENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subId/resourcegroups/rgname/providers/Microsoft.Authorization/denyAssignments/daId"
    );
  });

  test("denyAssignmentsListForScope and denyAssignmentsGet address scope-based paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/denyAssignments") ? json(LIST_RESULT) : json(DENY_ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.denyAssignmentsListForScope({ scope: "subscriptions/subId" });
    expect(list).toEqual(LIST_RESULT);
    const one = await client.denyAssignmentsGet({
      scope: "subscriptions/subId/resourcegroups/rgname",
      denyAssignmentId: "denyAssignmentId",
    });
    expect(one).toEqual(DENY_ASSIGNMENT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subId/providers/Microsoft.Authorization/denyAssignments"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subId/resourcegroups/rgname/providers/Microsoft.Authorization/denyAssignments/denyAssignmentId"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DENY_ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.denyAssignmentsGet({ scope: "subscriptions/subId", denyAssignmentId: "daId" })
    ).resolves.toEqual(DENY_ASSIGNMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .denyAssignmentsList({ subscriptionId: "sub" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.denyAssignmentsList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.denyAssignmentsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/{scope}/providers/Microsoft.Authorization/denyAssignments")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.denyAssignmentsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.denyAssignmentsList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /{denyAssignmentId}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.Authorization/denyAssignments/{denyAssignmentId}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("deny_assignments_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "deny_assignments_list");
    if (!tool) {
      throw new Error("deny_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("deny_assignments_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("deny_assignments_get", { scope: "subscriptions/subId" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("deny_assignments_get", {
      scope: "subscriptions/subId",
      denyAssignmentId: "daId",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("deny_assignments_list_for_resource returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch }));
    const ok = await server.callTool("deny_assignments_list_for_resource", {
      subscriptionId: "sub",
      resourceGroupName: "rgname",
      resourceProviderNamespace: "Microsoft.Storage",
      parentResourcePath: "parentResourcePath",
      resourceType: "storageAccounts",
      resourceName: "resourceName",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("deny_assignments_get_by_id handler serializes the deny assignment", async () => {
    const { fetch, calls } = mockFetch(() => json(DENY_ASSIGNMENT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "deny_assignments_get_by_id");
    if (!tool) {
      throw new Error("deny_assignments_get_by_id tool missing");
    }
    const result = await tool.handler({ denyAssignmentId: "/subscriptions/subId/providers/Microsoft.Authorization/denyAssignments/daId" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DENY_ASSIGNMENT));
    expect(calls[0]?.method).toBe("GET");
  });
});
