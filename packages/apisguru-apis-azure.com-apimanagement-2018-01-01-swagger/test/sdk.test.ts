import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { POLICY, POLICY_COLLECTION, POLICY_PATH, REGIONS, SERVICE, SNIPPETS, SUB_ID, TEMPLATES } from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const SERVICE_PARAMS = SERVICE;
const POLICY_PARAMS = { ...SERVICE_PARAMS, policyId: "policy" } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.policies}`,
      `DELETE ${TEMPLATES.policy}`,
      `GET ${TEMPLATES.policy}`,
      `HEAD ${TEMPLATES.policy}`,
      `PUT ${TEMPLATES.policy}`,
      `GET ${TEMPLATES.policySnippets}`,
      `GET ${TEMPLATES.regions}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("policyListByService hits the policies path with api-version and scope", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.policyListByService({ ...SERVICE_PARAMS, scope: "Tenant" });
    expect(result).toEqual(POLICY_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/policies`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.url.searchParams.get("scope")).toBe("Tenant");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("policyGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.policyGet(POLICY_PARAMS);
    expect(result).toEqual(POLICY);
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("policyGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.policyGetEntityTag(POLICY_PARAMS);
    expect(result).toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("policyCreateOrUpdate sends a JSON PUT body and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch });
    const payload = { properties: { policyContent: "<policies />" } };
    const result = await client.policyCreateOrUpdate({ ...POLICY_PARAMS, body: payload });
    expect(result.id).toBe(POLICY.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("policyDelete returns void for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.policyDelete(POLICY_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("policySnippetsListByService and regionsListByService forward paging parameters", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/regions") ? json(REGIONS) : json(SNIPPETS)));
    const client = createClient({ fetch });
    const snippets = await client.policySnippetsListByService({ ...SERVICE_PARAMS, scope: "Api" });
    expect(snippets).toEqual(SNIPPETS);
    const regions = await client.regionsListByService({ ...SERVICE_PARAMS, top: 5, skip: 0 });
    expect(regions).toEqual(REGIONS);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[1]?.url.searchParams.get("$skip")).toBe("0");
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(REGIONS));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.regionsListByService(SERVICE_PARAMS);
    await client.regionsListByService(SERVICE_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.policyGet(POLICY_PARAMS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.regionsListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.policyGet(POLICY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.regionsListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.policy, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATES.policy, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.regions)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(REGIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.regionsListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.regionsListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.policies}`,
      `DELETE ${TEMPLATES.policy}`,
      `GET ${TEMPLATES.policy}`,
      `HEAD ${TEMPLATES.policy}`,
      `PUT ${TEMPLATES.policy}`,
      `GET ${TEMPLATES.policySnippets}`,
      `GET ${TEMPLATES.regions}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_list_by_service");
    if (!tool) {
      throw new Error("policy_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_COLLECTION));
  });

  test("policy_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_get", { ...POLICY_PARAMS, policyId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_get", POLICY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("policy_create_or_update, policy_get_entity_tag and policy_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      return json(POLICY);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("policy_create_or_update", {
      ...POLICY_PARAMS,
      body: { properties: { policyContent: "<policies />" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("policy");
    const entityTag = await server.callTool("policy_get_entity_tag", POLICY_PARAMS);
    expect(entityTag.isError).toBeUndefined();
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const deleted = await server.callTool("policy_delete", POLICY_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "HEAD", "DELETE"]);
  });

  test("policy_snippets and regions tools hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/regions") ? json(REGIONS) : json(SNIPPETS)));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const snippets = await server.callTool("policy_snippets_list_by_service", { ...SERVICE_PARAMS });
    expect(snippets.isError).toBeUndefined();
    const regions = await server.callTool("regions_list_by_service", { ...SERVICE_PARAMS, top: 1 });
    expect(regions.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/policySnippets`,
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/regions`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
