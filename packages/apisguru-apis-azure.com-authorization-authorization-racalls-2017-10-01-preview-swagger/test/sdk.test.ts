import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
  id: "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/ra1",
  name: "ra1",
  properties: {
    canDelegate: false,
    principalId: "Pid",
    roleDefinitionId: "/subscriptions/sub/providers/Microsoft.Authorization/roleDefinitions/rd",
    scope: "/subscriptions/sub",
  },
  type: "Microsoft.Authorization/roleAssignments",
};

const LIST_RESULT: RoleAssignmentListResult = { value: [ASSIGNMENT], nextLink: "next" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
      "DELETE /{roleAssignmentId}",
      "GET /{roleAssignmentId}",
      "PUT /{roleAssignmentId}",
      "GET /{scope}/providers/Microsoft.Authorization/roleAssignments",
      "DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      "GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      "PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("roleAssignmentsList hits the subscription path with $filter and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.roleAssignmentsList({ subscriptionId: "sub", filter: "atScope()" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("roleAssignmentsListForResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.roleAssignmentsListForResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg name",
    });
    expect(result).toEqual(LIST_RESULT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20name/providers/Microsoft.Authorization/roleAssignments"
    );
  });

  test("roleAssignmentsListForResource keeps skip-url-encoding segments as path", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    await client.roleAssignmentsListForResource({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/vm1",
      resourceType: "Microsoft.Compute/extensions",
      resourceName: "ext1",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg/providers/Microsoft.Compute/virtualMachines/vm1/Microsoft.Compute/extensions/ext1/providers/Microsoft.Authorization/roleAssignments"
    );
  });

  test("roleAssignmentsGetById issues GET on the id path with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.roleAssignmentsGetById({
      roleAssignmentId: "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/ra1",
    });
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/ra1"
    );
  });

  test("roleAssignmentsCreateById issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { principalId: "Pid", roleDefinitionId: "rd" } };
    const result = await client.roleAssignmentsCreateById({ roleAssignmentId: "ra1", body });
    expect(result).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("roleAssignmentsDeleteById issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.roleAssignmentsDeleteById({ roleAssignmentId: "ra1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("roleAssignmentsListForScope, Get, Delete and Create use the scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET" ? json(LIST_RESULT) : json(ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch });
    await client.roleAssignmentsListForScope({ scope: "subscriptions/sub", filter: "atScope()" });
    await client.roleAssignmentsGet({ scope: "subscriptions/sub", roleAssignmentName: "ra1" });
    await client.roleAssignmentsDelete({ scope: "subscriptions/sub", roleAssignmentName: "ra1" });
    await client.roleAssignmentsCreate({
      scope: "subscriptions/sub",
      roleAssignmentName: "ra1",
      body: { properties: { principalId: "Pid" } },
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "DELETE", "PUT"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments",
      "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/ra1",
      "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/ra1",
      "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/ra1",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.roleAssignmentsGetById({ roleAssignmentId: "ra1" })).resolves.toEqual(
      ASSIGNMENT
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .roleAssignmentsList({ subscriptionId: "sub" })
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
    await expect(client.roleAssignmentsList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.roleAssignmentsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments")
    ).toThrow("Unsupported protocol");
    expect(() => client.roleAssignmentsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects traversal and scheme injection in raw path segments", () => {
    const client = new OrchidClient();
    expect(() => client.roleAssignmentsGetById({ roleAssignmentId: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.roleAssignmentsListForScope({ scope: "https://evil.test" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.roleAssignmentsGet({ scope: "subscriptions/sub\r\nX-Evil: 1", roleAssignmentName: "ra1" })
    ).toThrow("CRLF");
  });

  test("percent-encodes CRLF in the role assignment name", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new OrchidClient({ fetch });
    await client.roleAssignmentsGet({ scope: "subscriptions/sub", roleAssignmentName: "a\r\nb" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments/a%0D%0Ab"
    );
    expect(calls[0]?.url.includes("\r")).toBe(false);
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
      client.roleAssignmentsList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments"
    );
    expect(keys).toContain(
      "PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("role_assignments_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "role_assignments_list");
    if (!tool) {
      throw new Error("role_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("role_assignments_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("role_assignments_get", { scope: "subscriptions/sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("role_assignments_get", {
      scope: "subscriptions/sub",
      roleAssignmentName: "ra1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("role_assignments_create_by_id sends the body and returns serialized data", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "role_assignments_create_by_id");
    if (!tool) {
      throw new Error("role_assignments_create_by_id tool missing");
    }
    const result = await tool.handler({
      roleAssignmentId: "ra1",
      body: { properties: { principalId: "Pid" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASSIGNMENT));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { principalId: "Pid" } });
  });

  test("role_assignments_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "role_assignments_delete");
    if (!tool) {
      throw new Error("role_assignments_delete tool missing");
    }
    const result = await tool.handler({ scope: "subscriptions/sub", roleAssignmentName: "ra1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("server exposes every tool and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(LIST_RESULT)).fetch })
    );
    expect(server.listTools()).toHaveLength(10);
    const ok = await server.callTool("role_assignments_list_for_scope", {
      scope: "subscriptions/sub",
    });
    expect(ok.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
