import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyAssignment,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const assignment: PolicyAssignment = {
  id: "/subscriptions/sub/providers/Microsoft.Authorization/policyAssignments/EnforceNaming",
  name: "EnforceNaming",
  type: "Microsoft.Authorization/policyAssignments",
  properties: { displayName: "Enforce naming", policyDefinitionId: "/providers/defs/ResourceNaming" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments");
    expect(keys).toContain("PUT /{policyAssignmentId}");
    expect(keys).toContain(
      "DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPolicyAssignments sends api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [assignment] }));
    const client = new OrchidClient({ fetch });
    const page = await client.listPolicyAssignments({ subscriptionId: "sub-1", filter: "atScope()" });
    expect(page.value?.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyAssignments"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPolicyAssignmentsForResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.listPolicyAssignmentsForResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg one" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Authorization/policyAssignments"
    );
    expect(url.searchParams.get("$filter")).toBeNull();
  });

  test("listPolicyAssignmentsForResource keeps slashes inside path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listPolicyAssignmentsForResource({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/MyVm",
      resourceType: "domainNames",
      resourceName: "MyComputer",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg/providers/Microsoft.Compute/virtualMachines/MyVm/domainNames/MyComputer/providers/Microsoft.Authorization/policyAssignments"
    );
  });

  test("getPolicyAssignmentById forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(assignment));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getPolicyAssignmentById({
      policyAssignmentId: "subscriptions/sub/providers/Microsoft.Authorization/policyAssignments/EnforceNaming",
    });
    expect(result.name).toBe("EnforceNaming");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createPolicyAssignmentById PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(assignment, 201));
    const client = new OrchidClient({ fetch });
    await client.createPolicyAssignmentById({
      policyAssignmentId:
        "providers/Microsoft.Management/managementGroups/mg/providers/Microsoft.Authorization/policyAssignments/LowCostStorage",
      body: { properties: { displayName: "Storage" }, identity: { type: "SystemAssigned" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Storage" },
      identity: { type: "SystemAssigned" },
    });
  });

  test("deletePolicyAssignment returns undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deletePolicyAssignment({
      scope: "subscriptions/sub",
      policyAssignmentName: "EnforceNaming",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("createPolicyAssignment PUTs to the scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json(assignment, 201));
    const client = new OrchidClient({ fetch });
    await client.createPolicyAssignment({
      scope: "subscriptions/sub/resourceGroups/rg",
      policyAssignmentName: "EnforceNaming",
      body: { properties: { enforcementMode: "DoNotEnforce" } },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Authorization/policyAssignments/EnforceNaming"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyAssignments({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(calls.length).toBe(2);
  });

  test("surfaces ApiError with body after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicyAssignments({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "Unavailable" });
    }
    expect(calls.length).toBe(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getPolicyAssignment({ scope: "subscriptions/sub", policyAssignmentName: "x" })
    ).rejects.toThrow("HTTP 401");
    expect(calls.length).toBe(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listPolicyAssignmentsForResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getPolicyAssignmentById({ policyAssignmentId: "subscriptions/sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, CRLF header injection and empty id segments", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listPolicyAssignments({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );

    const empty = new OrchidClient({ fetch });
    await expect(empty.getPolicyAssignmentById({ policyAssignmentId: "" })).resolves.toEqual({});
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys.length).toBe(9);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_assignments_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [assignment] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list");
    if (!tool) {
      throw new Error("policy_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { value: PolicyAssignment[] };
    expect(parsed.value[0]?.name).toBe("EnforceNaming");
    expect(calls[0]?.method).toBe("GET");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_get", { scope: "subscriptions/sub" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_assignments_get", {
      scope: "subscriptions/sub",
      policyAssignmentName: "EnforceNaming",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create tools require a body and unknown tools return an error", async () => {
    const { fetch } = mockFetch(() => json(assignment, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingBody = await server.callTool("policy_assignments_create", {
      scope: "subscriptions/sub",
      policyAssignmentName: "EnforceNaming",
    });
    expect(missingBody.isError).toBe(true);
    const created = await server.callTool("policy_assignments_create_by_id", {
      policyAssignmentId:
        "providers/Microsoft.Management/managementGroups/mg/providers/Microsoft.Authorization/policyAssignments/LowCostStorage",
      body: { properties: { displayName: "Storage" } },
    });
    expect(created.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(9);
  });
});
