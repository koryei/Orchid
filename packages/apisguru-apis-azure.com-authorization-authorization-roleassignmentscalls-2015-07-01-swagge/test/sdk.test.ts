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

const SCOPE = "/subscriptions/sub/resourceGroups/rg";
const ASSIGNMENT_NAME = "8a4c1f6e-0000-4000-8000-000000000001";
const ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/roleAssignments/${ASSIGNMENT_NAME}`;

const ROLE_ASSIGNMENT: RoleAssignment = {
  id: ASSIGNMENT_ID,
  name: ASSIGNMENT_NAME,
  type: "Microsoft.Authorization/roleAssignments",
  properties: {
    scope: SCOPE,
    roleDefinitionId: "/subscriptions/sub/providers/Microsoft.Authorization/roleDefinitions/def",
    principalId: "principal-1",
  },
};

const LIST_RESULT: RoleAssignmentListResult = {
  value: [ROLE_ASSIGNMENT],
  nextLink: "https://management.azure.com/next-page",
};

const CREATE_BODY = {
  properties: {
    roleDefinitionId: "/subscriptions/sub/providers/Microsoft.Authorization/roleDefinitions/def",
    principalId: "principal-1",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(10);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments"
    );
    expect(keys).toContain("GET /{roleAssignmentId}");
    expect(keys).toContain("PUT /{roleAssignmentId}");
    expect(keys).toContain("DELETE /{roleAssignmentId}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.Authorization/roleAssignments");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription path with api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.list({ subscriptionId: "sub", filter: "atScope()" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Authorization/roleAssignments");
    expect(url.searchParams.get("api-version")).toBe("2015-07-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listForResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    await client.listForResourceGroup({ subscriptionId: "sub", resourceGroupName: "my rg" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/my%20rg/providers/Microsoft.Authorization/roleAssignments"
    );
  });

  test("listForResource keeps raw parent resource path separators", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    await client.listForResource({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceProviderNamespace: "Microsoft.Storage",
      parentResourcePath: "storageAccounts/account",
      resourceType: "blobServices/default",
      resourceName: "blobs",
      filter: "principalId eq 'p'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg/providers/Microsoft.Storage/storageAccounts/account/" +
        "blobServices/default/blobs/providers/Microsoft.Authorization/roleAssignments"
    );
    expect(url.searchParams.get("$filter")).toBe("principalId eq 'p'");
  });

  test("getById uses GET on the fully qualified assignment path with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ROLE_ASSIGNMENT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getById({ roleAssignmentId: ASSIGNMENT_ID });
    expect(result).toEqual(ROLE_ASSIGNMENT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
  });

  test("createById issues PUT with a JSON body and returns the created assignment", async () => {
    const { fetch, calls } = mockFetch(() => json(ROLE_ASSIGNMENT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createById({ roleAssignmentId: ASSIGNMENT_ID, body: CREATE_BODY });
    expect(result.name).toBe(ASSIGNMENT_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(CREATE_BODY));
  });

  test("deleteById issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteById({ roleAssignmentId: ASSIGNMENT_ID });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listForScope and get/create/remove operate on scope-based paths", async () => {
    const { fetch, calls } = mockFetch((url, _init, call) => {
      if (call === 1) return json(LIST_RESULT);
      if (url.pathname.endsWith(`/${ASSIGNMENT_NAME}`)) return json(ROLE_ASSIGNMENT, call === 2 ? 200 : 201);
      return json(ROLE_ASSIGNMENT);
    });
    const client = new OrchidClient({ fetch });
    await client.listForScope({ scope: SCOPE });
    await client.get({ scope: SCOPE, roleAssignmentName: ASSIGNMENT_NAME });
    await client.create({ scope: SCOPE, roleAssignmentName: ASSIGNMENT_NAME, body: CREATE_BODY });
    await client.remove({ scope: SCOPE, roleAssignmentName: ASSIGNMENT_NAME });
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${SCOPE}/providers/Microsoft.Authorization/roleAssignments`,
      `GET ${ASSIGNMENT_ID}`,
      `PUT ${ASSIGNMENT_ID}`,
      `DELETE ${ASSIGNMENT_ID}`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list({ subscriptionId: "sub" })).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("guards against missing params, bad protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments")
    ).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.list({ subscriptionId: "" })).toThrow("Missing required path parameter");
    expect(() => httpsClient.getById({ roleAssignmentId: "/subscriptions/../../etc/passwd" })).toThrow(
      "Path traversal rejected"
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
    await expect(client.list({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("role_assignments_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "role_assignments_list");
    if (!tool) {
      throw new Error("role_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(calls[0]?.method).toBe("GET");
  });

  test("role_assignments_create validates input and sends the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROLE_ASSIGNMENT, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("role_assignments_create", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("role_assignments_create", {
      scope: SCOPE,
      roleAssignmentName: ASSIGNMENT_NAME,
      body: CREATE_BODY,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ROLE_ASSIGNMENT));
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(CREATE_BODY));
  });

  test("role_assignments_get reports HTTP failures as error results", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("role_assignments_get", {
      scope: SCOPE,
      roleAssignmentName: ASSIGNMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handlers serialize an empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    for (const name of ["role_assignments_delete", "role_assignments_delete_by_id"]) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const input =
        name === "role_assignments_delete"
          ? { scope: SCOPE, roleAssignmentName: ASSIGNMENT_NAME }
          : { roleAssignmentId: ASSIGNMENT_ID };
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    }
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("list handlers for resource group, resource and scope reach the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const invoke = async (name: string, input: unknown): Promise<void> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    };
    await invoke("role_assignments_list_for_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    await invoke("role_assignments_list_for_resource", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceProviderNamespace: "Microsoft.Storage",
      parentResourcePath: "storageAccounts/account",
      resourceType: "blobServices/default",
      resourceName: "blobs",
    });
    await invoke("role_assignments_list_for_scope", { scope: SCOPE });
    await invoke("role_assignments_get_by_id", { roleAssignmentId: ASSIGNMENT_ID });
    await invoke("role_assignments_create_by_id", {
      roleAssignmentId: ASSIGNMENT_ID,
      body: CREATE_BODY,
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "GET", "PUT"]);
  });
});
