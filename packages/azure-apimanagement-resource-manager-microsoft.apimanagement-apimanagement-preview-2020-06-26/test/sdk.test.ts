import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SVC = "apim-orchid";
const POLICY_ID = "policy";

describe("SDK endpoint manifest", () => {
  test("declares 5 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(5);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("lists policies with the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ id: "p1" }], count: 1 }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const collection = await client.listPolicies(SUB, RG, SVC);
    expect(collection.count).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/policies`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
  });

  test("gets a policy with an export format", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ id: "p1", properties: { value: "<policies/>", format: "xml" } }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const policy = await client.getPolicy(SUB, RG, SVC, POLICY_ID, { exportFormat: "rawxml" });
    expect(policy.properties?.format).toBe("xml");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/policies/${POLICY_ID}`)).toBe(true);
    expect(url.searchParams.get("format")).toBe("rawxml");
  });

  test("creates or updates a policy with an If-Match header and JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "p1" }) }]);
    const client = new ApiManagementClient({ baseUrl: "https://management.azure.test", fetch });
    await client.createOrUpdatePolicy(
      SUB,
      RG,
      SVC,
      POLICY_ID,
      { properties: { value: "<policies/>", format: "xml" } },
      { ifMatch: "*" }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("if-match")).toBe("*");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.format).toBe("xml");
  });

  test("reads the ETag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch([{ headers: { etag: "W/\"abc\"" } }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    const result = await client.getPolicyEntityTag(SUB, RG, SVC, POLICY_ID);
    expect(result.etag).toBe('W/"abc"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("deletes a policy requiring If-Match", async () => {
    const { fetch, calls } = mockFetch([{ status: 204 }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    await client.deletePolicy(SUB, RG, SVC, POLICY_ID, { ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("if-match")).toBe("etag-1");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "p1" }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch });
    await client.getPolicy(SUB, "rg with space", SVC, POLICY_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/resourceGroups/rg%20with%20space/");
    expect(() =>
      buildUrl("https://management.azure.test", "/subscriptions/{subscriptionId}", {
        subscriptionId: "../admin",
      })
    ).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify({ value: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const collection = await client.listPolicies(SUB, RG, SVC);
    expect(collection.value).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ value: [{ id: "p1" }] }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const collection = await client.listPolicies(SUB, RG, SVC);
    expect(collection.value?.length).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) },
    ]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
    const failure = client.getPolicy(SUB, RG, SVC, "missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ error: { code: "NotFound", message: "missing" } });
    }
  });

  test("sends bearer auth and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, token: "secret-token" });
    await client.listPolicies(SUB, RG, SVC);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://management.azure.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.listPolicies(SUB, RG, SVC)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "p1", name: "policy" }) }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    const result = await callTool(
      "apim_getPolicy",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, policyId: POLICY_ID },
      context
    );
    expect(result).toEqual({ id: "p1", name: "policy" });
    expect(calls[0]?.url.endsWith(`/policies/${POLICY_ID}?api-version=2020-06-01-preview`)).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://management.azure.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("apim_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool(
        "apim_getPolicy",
        { subscriptionId: "", resourceGroupName: RG, serviceName: SVC, policyId: POLICY_ID },
        context
      )
    ).rejects.toThrow();
    await expect(
      callTool(
        "apim_listPolicies",
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, extra: 1 },
        context
      )
    ).rejects.toThrow();
  });

  test("deletes a policy through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 200 }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    await callTool(
      "apim_deletePolicy",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, policyId: POLICY_ID, ifMatch: "etag-9" },
      context
    );
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("if-match")).toBe("etag-9");
  });
});
