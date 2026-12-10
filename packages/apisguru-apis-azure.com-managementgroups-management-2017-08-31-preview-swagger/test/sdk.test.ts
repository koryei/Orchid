import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagementGroupListResult,
  type ManagementGroupWithHierarchy,
  type OperationListResult,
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

const GROUP_LIST: ManagementGroupListResult = {
  nextLink: "https://management.azure.com/providers/Microsoft.Management/managementGroups?$skiptoken=abc",
  value: [
    {
      id: "/providers/Microsoft.Management/managementGroups/10000000-d002-0000-0000-000000000000",
      name: "10000000-d002-0000-0000-000000000000",
      properties: {
        displayName: "Department 2 under Enrollment 1",
        tenantId: "10000000-0000-0000-0000-000000000000",
      },
      type: "/providers/Microsoft.Management/managementGroups",
    },
  ],
};

const GROUP_DETAIL: ManagementGroupWithHierarchy = {
  id: "/providers/Microsoft.Management/managementGroups/20000000-0001-0000-0000-000000000000",
  name: "20000000-0001-0000-0000-000000000000",
  properties: {
    children: [
      {
        childId: "/providers/Microsoft.Management/managementGroups/10000000-d001-0000-0000-000000000000",
        childType: "Department",
        displayName: "Department 1 under Enrollment 1",
      },
    ],
    details: {
      managementGroupType: "Enrollment",
      parent: { displayName: "Tenant Root Group", parentId: "root" },
      updatedBy: "Test",
      updatedTime: "2017-01-01T00:00:00.00Z",
      version: 1,
    },
    displayName: "Group 1 Tenant 2",
    tenantId: "20000000-0000-0000-0000-000000000000",
  },
  type: "/providers/Microsoft.Management/managementGroups",
};

const OPERATIONS: OperationListResult = {
  value: [
    {
      display: {
        operation: "read",
        provider: "Microsoft.Management",
        resource: "managementGroups",
      },
      name: "Microsoft.Management/managementGroups/read",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Management/managementGroups",
      "GET /providers/Microsoft.Management/managementGroups/{groupId}",
      "GET /providers/Microsoft.Management/operations",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("managementGroupsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.managementGroupsList();
    expect(result).toEqual(GROUP_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Management/managementGroups");
    expect(url.searchParams.get("api-version")).toBe("2017-08-31-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managementGroupsList forwards the $skiptoken continuation", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = createClient({ fetch });
    await client.managementGroupsList({ skiptoken: "token value", apiVersion: "2017-08-31-preview" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skiptoken")).toBe("token value");
    expect(url.searchParams.get("api-version")).toBe("2017-08-31-preview");
  });

  test("managementGroupsGet interpolates and encodes the groupId path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_DETAIL));
    const client = createClient({ fetch });
    const result = await client.managementGroupsGet({ groupId: "group/id" });
    expect(result).toEqual(GROUP_DETAIL);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Management/managementGroups/group%2Fid");
    expect(url.searchParams.get("api-version")).toBe("2017-08-31-preview");
    expect(url.searchParams.get("$expand")).toBeNull();
    expect(url.searchParams.get("$recurse")).toBeNull();
  });

  test("managementGroupsGet sends $expand and $recurse when requested", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_DETAIL));
    const client = new OrchidClient({ fetch });
    await client.managementGroupsGet({ groupId: "group-1", expand: "children", recurse: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("children");
    expect(url.searchParams.get("$recurse")).toBe("true");
  });

  test("operationsList returns the operation catalogue", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Management/operations");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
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

  test("tolerates an empty 200 body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).resolves.toBeUndefined();
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Management/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.managementGroupsGet({ groupId: "" })).toThrow("Missing required path parameter");
  });

  test("blocks CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Management/managementGroups",
      "GET /providers/Microsoft.Management/managementGroups/{groupId}",
      "GET /providers/Microsoft.Management/operations",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("management_groups_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "management_groups_list");
    if (!tool) {
      throw new Error("management_groups_list tool missing");
    }
    const result = await tool.handler({ skiptoken: "abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GROUP_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skiptoken")).toBe("abc");
  });

  test("management_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("management_groups_get", { expand: "children" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const badExpand = await server.callTool("management_groups_get", { groupId: "g", expand: "nope" });
    expect(badExpand.isError).toBe(true);
    const failure = await server.callTool("management_groups_get", { groupId: "g" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("operations_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(OPERATIONS)).fetch }));
    const ok = await server.callTool("operations_list", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
