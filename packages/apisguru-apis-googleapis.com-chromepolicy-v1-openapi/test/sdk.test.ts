import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ChromePolicyClient,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1/{customer}/policies/files:uploadPolicyFile",
      "POST /v1/{customer}/policies/groups:batchDelete",
      "POST /v1/{customer}/policies/groups:batchModify",
      "POST /v1/{customer}/policies/groups:listGroupPriorityOrdering",
      "POST /v1/{customer}/policies/groups:updateGroupPriorityOrdering",
      "POST /v1/{customer}/policies/networks:defineCertificate",
      "POST /v1/{customer}/policies/networks:defineNetwork",
      "POST /v1/{customer}/policies/networks:removeCertificate",
      "POST /v1/{customer}/policies/networks:removeNetwork",
      "POST /v1/{customer}/policies/orgunits:batchInherit",
      "POST /v1/{customer}/policies/orgunits:batchModify",
      "POST /v1/{customer}/policies:resolve",
      "GET /v1/{name}",
      "GET /v1/{parent}/policySchemas",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ChromePolicyClient", () => {
  test("listPolicySchemas builds the parent path with query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ policySchemas: [{ name: "customers/my_customer/policySchemas/chrome.users" }] })
    );
    const client = new ChromePolicyClient({ fetch });
    const result = await client.listPolicySchemas("customers/my_customer", {
      filter: "chrome.users",
      pageSize: 10,
    });
    expect(result.policySchemas?.[0]?.name).toBe("customers/my_customer/policySchemas/chrome.users");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://chromepolicy.googleapis.com");
    expect(url.pathname).toBe("/v1/customers/my_customer/policySchemas");
    expect(url.searchParams.get("filter")).toBe("chrome.users");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPolicySchema encodes the resource name segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "customers/my_customer/policySchemas/chrome.users" }));
    const client = createClient({ fetch });
    const schema = await client.getPolicySchema("customers/my_customer/policySchemas/chrome.users");
    expect(schema.name).toBe("customers/my_customer/policySchemas/chrome.users");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/customers/my_customer/policySchemas/chrome.users"
    );
  });

  test("resolvePolicies posts JSON with bearer authorization", async () => {
    const { fetch, calls } = mockFetch(() => json({ resolvedPolicies: [{ value: { policySchema: "chrome.users.A" } }] }));
    const client = new ChromePolicyClient({ fetch, accessToken: "token-123" });
    const response = await client.resolvePolicies("my_customer", {
      policySchemaFilter: "chrome.users.*",
      policyTargetKey: { targetResource: "orgunits/12345" },
    });
    expect(response.resolvedPolicies?.[0]?.value?.policySchema).toBe("chrome.users.A");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policySchemaFilter: "chrome.users.*",
      policyTargetKey: { targetResource: "orgunits/12345" },
    });
  });

  test("batchModifyOrgUnitPolicies forwards the request list", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChromePolicyClient({ fetch });
    const empty = await client.batchModifyOrgUnitPolicies("my_customer", {
      requests: [
        {
          policyTargetKey: { targetResource: "orgunits/1" },
          policyValue: { policySchema: "chrome.users.A", value: { enabled: true } },
          updateMask: "value",
        },
      ],
    });
    expect(empty).toEqual({});
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/my_customer/policies/orgunits:batchModify");
    expect(JSON.parse(calls[0]?.body ?? "{}").requests).toHaveLength(1);
  });

  test("uploadPolicyFile uses the octet-stream content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ downloadUri: "https://example.test/file" }));
    const client = new ChromePolicyClient({ fetch });
    const response = await client.uploadPolicyFile("my_customer", { policyField: "chrome.users.A.file" });
    expect(response.downloadUri).toBe("https://example.test/file");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("applies Google system query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChromePolicyClient({ fetch });
    await client.batchDeleteGroupPolicies(
      "my_customer",
      { requests: [] },
      { query: { alt: "json", prettyPrint: true, quotaUser: "tester" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new ChromePolicyClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getPolicySchema("../secret")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and respects custom base paths", () => {
    expect(() =>
      new ChromePolicyClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "x" })
    ).toThrow("Unsupported protocol");
    const client = new ChromePolicyClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1/{name}", { name: "customers/1" }).toString()).toBe(
      "https://example.test/api/v1/customers/1"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ policySchemas: [] })
    );
    const client = new ChromePolicyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicySchemas("customers/1")).resolves.toEqual({ policySchemas: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ChromePolicyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.resolvePolicies("my_customer", {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ChromePolicyClient({ fetch, maxRetries: 3 });
    await expect(client.getPolicySchema("customers/1/policySchemas/x")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ChromePolicyClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicySchemas("customers/1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ChromePolicyClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listPolicySchemas("customers/1")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("forwards the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ChromePolicyClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPolicySchemas("customers/1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_policy_schemas handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ policySchemas: [{ name: "customers/1/policySchemas/a" }] }));
    const tools = createMcpTools(new ChromePolicyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_policy_schemas");
    if (!tool) {
      throw new Error("list_policy_schemas tool missing");
    }
    const result = await tool.handler({ parent: "customers/1", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"policySchemas":[{"name":"customers/1/policySchemas/a"}]}');
  });

  test("resolve_policies validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ChromePolicyClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("resolve_policies", { customer: "my_customer", pageSize: 0 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_policy_schema", { name: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("resolve_policies", { customer: "my_customer" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ChromePolicyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-chromepolicy-v1-openapi");
  });
});
