import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagementGroupsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ManagementGroupsGetInput,
  ManagementGroupsListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const MANAGEMENT_GROUP = {
  id: "/providers/Microsoft.Management/managementGroups/20000000-0001-0000-0000-000000000000",
  name: "20000000-0001-0000-0000-000000000000",
  type: "/providers/Microsoft.Management/managementGroups",
  properties: {
    displayName: "Group 1 Tenant 2",
    tenantId: "20000000-0000-0000-0000-000000000000",
    details: { managementGroupType: "Enrollment", parent: { parentId: "parent-1" }, version: 1 },
  },
};

const MANAGEMENT_GROUPS_LIST = {
  value: [
    {
      id: "/providers/Microsoft.Management/managementGroups/10000000-d002-0000-0000-000000000000",
      name: "10000000-d002-0000-0000-000000000000",
      type: "/providers/Microsoft.Management/managementGroups",
      properties: { displayName: "Department 2 under Enrollment 1" },
    },
  ],
  nextLink: "https://management.azure.com/next?$skiptoken=token-2",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 3 Management Groups operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Management/managementGroups")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.Management/managementGroups/{groupId}")).toBe(true);
    expect(keys.has("GET /providers/Microsoft.Management/operations")).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("management_groups_get")?.operationId).toBe("ManagementGroups_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes template parameters", () => {
    expect(
      buildPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId: "group-1" })
    ).toBe("/providers/Microsoft.Management/managementGroups/group-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/managementGroups/{groupId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and keeps segment slashes", () => {
    expect(sanitizePathParam("10000000-e001-0000")).toBe("10000000-e001-0000");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ManagementGroupsClient", () => {
  test("listManagementGroups calls the collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUPS_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listManagementGroups();

    expect(result?.value?.[0]?.properties?.displayName).toBe("Department 2 under Enrollment 1");
    expect(result?.nextLink).toContain("token-2");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Management/managementGroups");
    expect(url.searchParams.get("api-version")).toBe("2017-08-31-preview");
  });

  test("listManagementGroups forwards $skiptoken", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUPS_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listManagementGroups({ skipToken: "token-2" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$skiptoken")).toBe("token-2");
  });

  test("getManagementGroup forwards $expand and $recurse", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUP)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getManagementGroup({
      groupId: "20000000-0001-0000-0000-000000000000",
      expand: "children",
      recurse: true,
    });

    expect(result?.properties?.details?.managementGroupType).toBe("Enrollment");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/20000000-0001-0000-0000-000000000000"
    );
    expect(url.searchParams.get("$expand")).toBe("children");
    expect(url.searchParams.get("$recurse")).toBe("true");
  });

  test("listOperations returns the operation list", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "Microsoft.Management/managementGroups/read" }], nextLink: "next" }),
    ]);
    const client = new ManagementGroupsClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Management/managementGroups/read");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Management/operations");
  });

  test("honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUPS_LIST)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listManagementGroups();

    expect(mock.calls[0]?.url).toStartWith("https://example.test/providers/Microsoft.Management/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(MANAGEMENT_GROUPS_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listManagementGroups();

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until retries are exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getManagementGroup({ groupId: "missing" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty group id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUP)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getManagementGroup({ groupId: "" })).rejects.toThrow("groupId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUPS_LIST)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listManagementGroups()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUPS_LIST)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listManagementGroups()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("management_groups_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUPS_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "management_groups_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ skipToken: "token-2" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$skiptoken")).toBe("token-2");
  });

  test("management_groups_get handler returns the management group", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUP)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "management_groups_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ groupId: "20000000-0001-0000-0000-000000000000", expand: "children" });
    expect(result).toEqual(MANAGEMENT_GROUP);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("children");
  });

  test("management_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "management_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("management_groups_get handler rejects an invalid payload", async () => {
    const mock = makeFetch([jsonResponse(MANAGEMENT_GROUP)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "management_groups_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ groupId: "" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("ManagementGroupsListInput rejects unknown properties", () => {
    expect(ManagementGroupsListInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(ManagementGroupsListInput.safeParse({}).success).toBe(true);
  });

  test("ManagementGroupsGetInput requires groupId and constrains expand", () => {
    expect(ManagementGroupsGetInput.safeParse({}).success).toBe(false);
    expect(ManagementGroupsGetInput.safeParse({ groupId: "" }).success).toBe(false);
    expect(ManagementGroupsGetInput.safeParse({ groupId: "g", expand: "parents" }).success).toBe(false);
    expect(ManagementGroupsGetInput.safeParse({ groupId: "g", expand: "children", recurse: true }).success).toBe(
      true
    );
  });
});
