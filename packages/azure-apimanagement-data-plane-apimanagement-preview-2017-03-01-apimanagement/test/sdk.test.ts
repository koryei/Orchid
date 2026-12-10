import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyCollection,
  type RegionListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const POLICY_PAGE: PolicyCollection = {
  count: 1,
  value: [{ id: "/policies/policy", policyContent: "<policies><inbound /></policies>" }],
};

const REGIONS: RegionListResult = {
  count: 2,
  value: [
    { name: "West US", isMasterRegion: true, isDeleted: false },
    { name: "East US", isMasterRegion: false, isDeleted: false },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /policies",
      "GET /policies/{policyId}",
      "PUT /policies/{policyId}",
      "DELETE /policies/{policyId}",
      "GET /policySnippets",
      "GET /regions",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Policy_List",
      "Policy_Get",
      "Policy_CreateOrUpdate",
      "Policy_Delete",
      "PolicySnippets_List",
      "Regions_List",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listPolicies hits /policies with scope and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "apim-key" });
    const result = await client.listPolicies({ scope: "Tenant" });
    expect(result.value?.[0]?.policyContent).toBe("<policies><inbound /></policies>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/policies");
    expect(url.searchParams.get("scope")).toBe("Tenant");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("apim-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("every operation targets its OpenAPI path and method", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/regions" ? json(REGIONS) : json(POLICY_PAGE)
    );
    const client = new OrchidClient({ fetch });
    await client.listPolicies();
    await client.getPolicy({ policyId: "policy" });
    await client.createOrUpdatePolicy({
      policyId: "policy",
      body: { policyContent: "<policies />" },
    });
    await client.deletePolicy({ policyId: "policy", ifMatch: "*" });
    await client.listPolicySnippets({ scope: "All" });
    await client.listRegions();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /policies",
      "GET /policies/policy",
      "PUT /policies/policy",
      "DELETE /policies/policy",
      "GET /policySnippets",
      "GET /regions",
    ]);
  });

  test("listRegions returns the region list result", async () => {
    const { fetch, calls } = mockFetch(() => json(REGIONS));
    const client = createClient({ fetch, apiVersion: "2016-10-10" });
    const result = await client.listRegions();
    expect(result.value).toHaveLength(2);
    expect(result.value?.[0]?.isMasterRegion).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-10-10");
  });

  test("createOrUpdatePolicy sends the JSON body and honours api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ policyContent: "<policies />" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePolicy(
      { policyId: "policy", body: { policyContent: "<policies />" } },
      { apiVersion: "2019-12-01" }
    );
    expect(result.policyContent).toBe("<policies />");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policyContent: "<policies />" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-12-01");
  });

  test("deletePolicy forwards If-Match and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.deletePolicy({ policyId: "policy", ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(POLICY_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listPolicies();
    expect(result).toEqual(POLICY_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRegions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicySnippets()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRegions()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects invalid inputs before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getPolicy({ policyId: "  " })).rejects.toThrow("Invalid policyId");
    await expect(client.deletePolicy({ policyId: "policy", ifMatch: "" })).rejects.toThrow("Invalid If-Match");
    await expect(
      client.createOrUpdatePolicy({ policyId: "policy", body: { policyContent: "" } })
    ).rejects.toThrow("Invalid policyContent");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal and unsupported protocols", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/policies/../../secrets")).toThrow("Unsafe path segment");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/policies")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listRegions()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRegions({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_list");
    if (!tool) {
      throw new Error("policy_list tool missing");
    }
    const result = await tool.handler({ scope: "Api" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("scope")).toBe("Api");
  });

  test("policy_create_or_update handler sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ policyContent: "<policies>x</policies>" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("policy_create_or_update", {
      policyId: "policy",
      body: { policyContent: "<policies>x</policies>" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policyContent: "<policies>x</policies>" });
  });

  test("policy_delete handler requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_delete", { policyId: "policy" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("policy_delete", { policyId: "policy", ifMatch: "*" });
    expect(valid.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("regions_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
