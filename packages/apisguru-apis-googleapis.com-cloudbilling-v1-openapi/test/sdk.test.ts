import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudBillingClient,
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

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v1/billingAccounts");
    expect(keys).toContain("POST /v1/billingAccounts");
    expect(keys).toContain("GET /v1/services");
    expect(keys).toContain("GET /v1/{destinationParent}/{name}:move");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/billingInfo");
    expect(keys).toContain("PUT /v1/{name}/billingInfo");
    expect(keys).toContain("GET /v1/{name}/projects");
    expect(keys).toContain("POST /v1/{name}:move");
    expect(keys).toContain("GET /v1/{parent}/billingAccounts");
    expect(keys).toContain("POST /v1/{parent}/billingAccounts");
    expect(keys).toContain("GET /v1/{parent}/skus");
    expect(keys).toContain("GET /v1/{parent}/subAccounts");
    expect(keys).toContain("POST /v1/{parent}/subAccounts");
    expect(keys).toContain("GET /v1/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(new Set(keys).size).toBe(18);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("every endpoint is also exposed as an MCP tool", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
  });
});

describe("CloudBillingClient", () => {
  test("servicesList hits GET /v1/services and decodes JSON", async () => {
    const payload = { services: [{ name: "services/DA34-426B-A397", serviceId: "DA34-426B-A397" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CloudBillingClient({ fetch });
    const result = await client.servicesList({ pageSize: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://cloudbilling.googleapis.com");
    expect(url.pathname).toBe("/v1/services");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("billingAccountsGet encodes the resource name path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "billingAccounts/012345-567890-ABCDEF", open: true }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const account = await client.billingAccountsGet({ name: "billingAccounts/012345-567890-ABCDEF" });
    expect(account.open).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/billingAccounts/012345-567890-ABCDEF");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("billingAccountsPatch sends PATCH with JSON body and update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "billingAccounts/1", displayName: "Renamed" }));
    const client = new CloudBillingClient({ fetch });
    const updated = await client.billingAccountsPatch({
      name: "billingAccounts/1",
      updateMask: "display_name",
      body: { displayName: "Renamed" },
    });
    expect(updated.displayName).toBe("Renamed");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("display_name");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Renamed" });
  });

  test("projectsUpdateBillingInfo issues a PUT with the billing info body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p1/billingInfo", billingEnabled: true }));
    const client = new CloudBillingClient({ fetch });
    const info = await client.projectsUpdateBillingInfo({
      name: "projects/p1",
      body: { billingAccountName: "billingAccounts/1" },
    });
    expect(info.billingEnabled).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p1/billingInfo");
  });

    test("billingAccountsGetIamPolicy maps dotted query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new CloudBillingClient({ fetch, defaultQuery: { key: "api-key" } });
    const policy = await client.billingAccountsGetIamPolicy({
      resource: "billingAccounts/1",
      optionsRequestedPolicyVersion: 3,
    });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/billingAccounts/1:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new CloudBillingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesList()).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new CloudBillingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.servicesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new CloudBillingClient({ fetch, maxRetries: 3 });
    await expect(client.billingAccountsList()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudBillingClient({ fetch, maxRetries: 0 });
    await expect(client.servicesList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudBillingClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.servicesList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal in resource names", () => {
    const client = new CloudBillingClient();
    expect(() => client.billingAccountsGet({ name: "billingAccounts/../../admin" })).toThrow("Path traversal blocked");
  });

  test("rejects non-http base URLs", () => {
    const client = new CloudBillingClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/services")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes 18 strict Zod-schema tools with handlers", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("billing_accounts_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "billingAccounts/1", displayName: "Main" }));
    const tools = createMcpTools(new CloudBillingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "billing_accounts_get");
    if (!tool) {
      throw new Error("billing_accounts_get tool missing");
    }
    const result = await tool.handler({ name: "billingAccounts/1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "billingAccounts/1", displayName: "Main" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new CloudBillingClient({ fetch }));
    const invalid = await server.callTool("billing_accounts_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("billing_accounts_get", { name: "billingAccounts/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new CloudBillingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
