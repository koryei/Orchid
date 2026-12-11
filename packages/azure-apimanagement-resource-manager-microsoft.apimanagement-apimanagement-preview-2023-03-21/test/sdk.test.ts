import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE = "apim-orchid";
const EXPECTED_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/policyDescriptions`;

const COLLECTION = {
  count: 2,
  value: [
    { id: "policy-1", name: "rate-limit", properties: { description: "Throttle by key", scope: 1 } },
    { id: "policy-2", name: "validate-jwt", properties: { description: "Validate JWT", scope: 2 } },
  ],
};

const BASE_PARAMS = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const [endpoint] = SDK_ENDPOINTS;
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.operationId).toBe("PolicyDescription_ListByService");
    expect(endpoint?.path).toContain("/policyDescriptions");
  });
});

describe("OrchidClient", () => {
  test("listPolicyDescriptions builds the resource path and query string", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listPolicyDescriptions({ ...BASE_PARAMS, scope: "All" });
    expect(result).toEqual(COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(EXPECTED_PATH);
    expect(url.searchParams.get("scope")).toBe("All");
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("omits optional query params and honours a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/", apiVersion: "2024-01-01" });
    await client.listPolicyDescriptions(BASE_PARAMS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.has("scope")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2024-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("encodes path parameters and rejects traversal segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listPolicyDescriptions({ ...BASE_PARAMS, resourceGroupName: "rg orchid/../x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("rg%20orchid%2F..%2Fx");
    await expect(client.listPolicyDescriptions({ ...BASE_PARAMS, subscriptionId: ".." })).rejects.toThrow(
      "traversal"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listPolicyDescriptions(BASE_PARAMS);
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicyDescriptions(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicyDescriptions(BASE_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicyDescriptions(BASE_PARAMS)).rejects.toThrow("Malformed JSON response");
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
      client.listPolicyDescriptions(BASE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/policyDescriptions")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "value\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(injected.listPolicyDescriptions(BASE_PARAMS)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const [tool] = MCP_TOOLS;
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(SDK_ENDPOINTS[0]?.path ?? "");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(BASE_PARAMS).success).toBe(true);
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("policy description tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, scope: "Api" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(COLLECTION);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("scope")).toBe("Api");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_description_list_by_service", { scope: "All" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_description_list_by_service", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and tools are listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toContain("azure-apimanagement");
  });
});
