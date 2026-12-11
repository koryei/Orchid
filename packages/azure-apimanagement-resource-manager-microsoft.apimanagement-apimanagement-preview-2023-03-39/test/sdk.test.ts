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

const SERVICE = {
  subscriptionId: "0000-1111",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";

const POLICY_BASE = `/subscriptions/${SERVICE.subscriptionId}/resourceGroups/${SERVICE.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE.serviceName}/policies`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(5);
    expect(keys).toContain(`GET ${POLICY_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${POLICY_TEMPLATE}/{policyId}`);
    expect(keys).toContain(`GET ${POLICY_TEMPLATE}/{policyId}`);
    expect(keys).toContain(`PUT ${POLICY_TEMPLATE}/{policyId}`);
    expect(keys).toContain(`DELETE ${POLICY_TEMPLATE}/{policyId}`);
  });
});

describe("OrchidClient", () => {
  test("policiesListByService sends api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], count: 0 }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const collection = await client.policiesListByService(SERVICE);
    expect(collection.count).toBe(0);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(POLICY_BASE);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ properties: { value: "<policies/>" } }, 200, { ETag: '"etag-1"' })
    );
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.policyGet({
      ...SERVICE,
      resourceGroupName: "rg/orchid",
      policyId: "policy",
      format: "rawxml",
    });
    expect(result.etag).toBe('"etag-1"');
    expect(result.policy?.properties?.value).toBe("<policies/>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_BASE.replace("rg-orchid", "rg%2Forchid") + "/policy");
    expect(url.searchParams.get("format")).toBe("rawxml");
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
  });

  test("policyGetEntityTag probes with HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"v2"' } })
    );
    const client = new OrchidClient({ fetch });
    const tag = await client.policyGetEntityTag({ ...SERVICE, policyId: "policy" });
    expect(tag).toEqual({ etag: '"v2"', status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICY_BASE}/policy`);
  });

  test("policyCreateOrUpdate sends the body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ properties: { format: "xml" } }, 201, { ETag: '"new"' })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.policyCreateOrUpdate({
      ...SERVICE,
      policyId: "policy",
      ifMatch: '"old"',
      body: { properties: { value: "<policies/>", format: "xml" } },
    });
    expect(result.etag).toBe('"new"');
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"old"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { value: "<policies/>", format: "xml" },
    });
  });

  test("policyDelete requires If-Match and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.policyDelete({ ...SERVICE, policyId: "policy", ifMatch: '"etag"' })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policiesListByService(SERVICE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .policyGet({ ...SERVICE, policyId: "policy" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.policiesListByService(SERVICE)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.policyGet({ ...SERVICE, policyId: "policy" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path params, bad protocols and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(`${POLICY_TEMPLATE}/{policyId}`, SERVICE)).toThrow(
      "Missing path parameter: policyId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x", {})).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      accessToken: "abc\r\nX-Evil: 1",
    });
    await expect(injected.policiesListByService(SERVICE)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const ids = MCP_TOOLS.map((tool) => tool.operationId);
    expect(ids).toContain("Policy_ListByService");
    expect(ids).toContain("Policy_CreateOrUpdate");
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(5);
  });

  test("policy_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ properties: { format: "xml" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_get");
    if (!tool) {
      throw new Error("policy_get tool missing");
    }
    const result = await tool.handler({ ...SERVICE, policyId: "policy" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ etag: null, policy: { properties: { format: "xml" } } })
    );
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_list_by_service", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_list_by_service", SERVICE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-39"
    );
    expect(server.version).toBe("2023-03-01-preview");
  });
});
