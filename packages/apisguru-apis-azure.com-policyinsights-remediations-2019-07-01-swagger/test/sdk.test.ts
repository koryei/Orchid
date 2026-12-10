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

const SUB = "35ee058e-5fa0-414c-8145-3ebb8d09b6e2";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations"
    );
    expect(keys).toContain(
      "PUT /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}"
    );
    expect(keys).toContain(
      "POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Remediations_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listForSubscription sends api-version and paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "r1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listForSubscription({ subscriptionId: SUB }, { top: 5, filter: "name eq 'r1'" });
    expect(result.value).toEqual([{ name: "r1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.PolicyInsights/remediations`);
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("name eq 'r1'");
  });

  test("getAtManagementGroup defaults the namespace and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "storage Remediation" }));
    const client = createClient({ fetch });
    const result = await client.getAtManagementGroup({ managementGroupId: "financeMg" }, "storage Remediation");
    expect(result.name).toBe("storage Remediation");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/financeMg/providers/Microsoft.PolicyInsights/remediations/storage%20Remediation"
    );
  });

  test("createOrUpdateAtResourceGroup sends a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "storageRemediation" }, 201));
    const client = new OrchidClient({ fetch });
    const body = {
      properties: {
        policyAssignmentId: `/subscriptions/${SUB}/providers/microsoft.authorization/policyassignments/a1`,
        resourceDiscoveryMode: "ReEvaluateCompliance" as const,
      },
    };
    const result = await client.createOrUpdateAtResourceGroup(
      { subscriptionId: SUB, resourceGroupName: "myResourceGroup" },
      "storageRemediation",
      body
    );
    expect(result.name).toBe("storageRemediation");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/myResourceGroup/providers/Microsoft.PolicyInsights/remediations/storageRemediation`
    );
  });

  test("resource-scoped calls keep the raw resource id unencoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const resourceId = `subscriptions/${SUB}/resourcegroups/myResourceGroup/providers/microsoft.storage/storageaccounts/storAc1`;
    await client.listForResource({ resourceId: `/${resourceId}` });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${resourceId}/providers/Microsoft.PolicyInsights/remediations`);
  });

  test("listDeploymentsAtResource issues a POST with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ status: "Succeeded" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listDeploymentsAtResource(
      { resourceId: `subscriptions/${SUB}/resourcegroups/rg1/providers/microsoft.storage/storageaccounts/s1` },
      "myRemediation"
    );
    expect(result.value?.[0]?.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/remediations/myRemediation/listDeployments")).toBe(true);
  });

  test("deleteAtSubscription tolerates an empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteAtSubscription({ subscriptionId: SUB }, "storageRemediation")).resolves.toBeUndefined();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "Unavailable" } }, 503, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAtSubscription({ subscriptionId: SUB }, "r1")).resolves.toEqual({ name: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Throttled" } }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listForSubscription({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "Throttled" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAtResourceGroup({ subscriptionId: SUB, resourceGroupName: "rg" }, "x")).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cancelAtSubscription({ subscriptionId: SUB }, "r1")).rejects.toThrow("Malformed JSON response");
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
      client.listForManagementGroup({ managementGroupId: "mg" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("strips CRLF from injected header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.listForSubscription({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("requires path parameters to be present", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getAtSubscription({ subscriptionId: "" }, "r1")).rejects.toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(MCP_TOOLS.every((tool) => tool.operationId.length > 0)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("remediations_list_for_subscription handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "r1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "remediations_list_for_subscription");
    if (!tool) {
      throw new Error("remediations_list_for_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"r1"}]}');
    expect(calls).toHaveLength(1);
  });

  test("create_or_update handler forwards the body and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "r1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("remediations_create_or_update_at_subscription", {
      subscriptionId: SUB,
      remediationName: "r1",
      body: { properties: { resourceDiscoveryMode: "Bogus" } },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("remediations_create_or_update_at_subscription", {
      subscriptionId: SUB,
      remediationName: "r1",
      body: { properties: { resourceDiscoveryMode: "ExistingNonCompliant" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { resourceDiscoveryMode: "ExistingNonCompliant" },
    });
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("remediations_get_at_resource", {
      resourceId: `subscriptions/${SUB}/resourcegroups/rg/providers/microsoft.storage/storageaccounts/s1`,
      remediationName: "r1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
