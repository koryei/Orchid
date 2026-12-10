import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const SUB = "ae640e6b-ba3e-4256-9d62-2993eecfa6f2";

const assignment = {
  id: `/subscriptions/${SUB}/providers/Microsoft.Authorization/policyAssignments/EnforceNaming`,
  name: "EnforceNaming",
  type: "Microsoft.Authorization/policyAssignments",
  properties: {
    displayName: "Enforce resource naming rules",
    policyDefinitionId: `/subscriptions/${SUB}/providers/Microsoft.Authorization/policyDefinitions/ResourceNaming`,
    scope: `/subscriptions/${SUB}`,
  },
  sku: { name: "A0", tier: "Free" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain("GET /{policyAssignmentId}");
    expect(
      keys.filter((key) => key.endsWith("/{policyAssignmentId}")).sort()
    ).toEqual(["DELETE /{policyAssignmentId}", "GET /{policyAssignmentId}", "PUT /{policyAssignmentId}"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPolicyAssignments hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [assignment], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listPolicyAssignments({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Authorization/policyAssignments`);
    expect(url.searchParams.get("api-version")).toBe("2018-03-01");
    expect(url.searchParams.get("$filter")).toBe(null);
  });

  test("listPolicyAssignmentsForResourceGroup forwards $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listPolicyAssignmentsForResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: "TestResourceGroup",
      filter: "atScope()",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/TestResourceGroup/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(url.searchParams.get("$filter")).toBe("atScope()");
  });

  test("listPolicyAssignmentsForResource keeps raw parent/type segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listPolicyAssignmentsForResource({
      subscriptionId: SUB,
      resourceGroupName: "TestResourceGroup",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/MyTestVm",
      resourceType: "domainNames",
      resourceName: "MyTestComputer.cloudapp.net",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/TestResourceGroup/providers/Microsoft.Compute/virtualMachines/MyTestVm/domainNames/MyTestComputer.cloudapp.net/providers/Microsoft.Authorization/policyAssignments`
    );
  });

  test("getPolicyAssignmentById sends bearer auth and decodes the assignment", async () => {
    const { fetch, calls } = mockFetch(() => json(assignment));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.getPolicyAssignmentById({
      policyAssignmentId:
        "providers/Microsoft.Management/managementGroups/MyManagementGroup/providers/Microsoft.Authorization/policyAssignments/LowCostStorage",
    });
    expect(result.name).toBe("EnforceNaming");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createPolicyAssignmentById PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(assignment, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createPolicyAssignmentById({
      policyAssignmentId: `/subscriptions/${SUB}/providers/Microsoft.Authorization/policyAssignments/EnforceNaming`,
      body: assignment,
    });
    expect(created.name).toBe("EnforceNaming");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(assignment);
  });

  test("deletePolicyAssignment returns undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deletePolicyAssignment({
      scope: `subscriptions/${SUB}`,
      policyAssignmentName: "EnforceNaming",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Authorization/policyAssignments/EnforceNaming`
    );
  });

  test("createPolicyAssignment PUTs to the scope path", async () => {
    const { fetch, calls } = mockFetch(() => json(assignment, 201));
    const client = new OrchidClient({ fetch });
    await client.createPolicyAssignment({
      scope: `subscriptions/${SUB}/resourceGroups/rg1`,
      policyAssignmentName: "EnforceNaming",
      body: assignment,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.Authorization/policyAssignments/EnforceNaming`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyAssignments({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicyAssignments({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getPolicyAssignment({ scope: `subscriptions/${SUB}`, policyAssignmentName: "x" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicyAssignments({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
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
      client.listPolicyAssignments({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.deletePolicyAssignment({ scope: "../../etc", policyAssignmentName: "x" })
    ).toThrow("Unsafe path segment");
    expect(() =>
      client.getPolicyAssignment({ scope: `subscriptions/${SUB}`, policyAssignmentName: "" })
    ).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [assignment] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list");
    if (!tool) {
      throw new Error("policy_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [assignment] });
  });

  test("create handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(assignment, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_create", { scope: `subscriptions/${SUB}` });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("policy_assignments_create", {
      scope: `subscriptions/${SUB}`,
      policyAssignmentName: "EnforceNaming",
      body: assignment,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(assignment);
  });

  test("HTTP failures become tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("policy_assignments_get_by_id", {
      policyAssignmentId:
        "providers/Microsoft.Management/managementGroups/x/providers/Microsoft.Authorization/policyAssignments/y",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
