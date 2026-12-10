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

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SERVICE_PREFIX}/{policyId}`;

const LIVE_SERVICE_PREFIX =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policies";
const LIVE_POLICY_URL = `${LIVE_SERVICE_PREFIX}/policy`;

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

const serviceParams = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const policyParams = { ...serviceParams, policyId: "policy" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_PREFIX}`,
      `HEAD ${POLICY_PATH}`,
      `GET ${POLICY_PATH}`,
      `PUT ${POLICY_PATH}`,
      `DELETE ${POLICY_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Policy_ListByService",
      "Policy_GetEntityTag",
      "Policy_Get",
      "Policy_CreateOrUpdate",
      "Policy_Delete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listPolicies hits the collection URL with api-version and OData params", async () => {
    const payload = { value: [{ name: "policy", properties: { value: "<policies/>" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listPolicies({
      ...serviceParams,
      filter: "name eq 'policy'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(LIVE_SERVICE_PREFIX);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'policy'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPolicy returns the policy contract and forwards the export format", async () => {
    const payload = { name: "policy", properties: { value: "<policies/>", format: "xml" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, accessToken: "token-1" });
    const result = await client.getPolicy({ ...policyParams, format: "rawxml" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(LIVE_POLICY_URL);
    expect(url.searchParams.get("format")).toBe("rawxml");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getPolicyEntityTag reads the ETag response header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"abc123"' } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getPolicyEntityTag(policyParams);
    expect(result.etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LIVE_POLICY_URL);
  });

  test("createOrUpdatePolicy sends a JSON body and If-Match header", async () => {
    const body = { properties: { value: "<policies/>" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "policy" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePolicy({
      ...policyParams,
      body,
      ifMatch: '"etag-1"',
    });
    expect(result.name).toBe("policy");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deletePolicy resolves on 204 and sends the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deletePolicy({ ...policyParams, ifMatch: '"etag-2"' })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-2"');
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicies(serviceParams)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPolicy(policyParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deletePolicy({ ...policyParams, ifMatch: '"x"' })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPolicy(policyParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPolicy(policyParams, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and keeps same-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/policies")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(safe.buildUrl("/subscriptions").origin).toBe("https://management.azure.com");
  });

  test("encodes path parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(`/subscriptions/${encodeURIComponent("a/b")}`);
    expect(url.pathname).toBe("/subscriptions/a%2Fb");
    expect(url.searchParams.get("api-version")).toBeNull();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nInjected: 1" } });
    await expect(client.listPolicies(serviceParams)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SERVICE_PREFIX}`,
      `HEAD ${POLICY_PATH}`,
      `GET ${POLICY_PATH}`,
      `PUT ${POLICY_PATH}`,
      `DELETE ${POLICY_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() =>
      json({ name: "policy", properties: { value: "<policies/>" } })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_get");
    if (!tool) {
      throw new Error("policy_get tool missing");
    }
    const result = await tool.handler(policyParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"policy","properties":{"value":"<policies/>"}}');
  });

  test("policy_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_create_or_update", {
      ...policyParams,
      body: { properties: { value: 1 } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_create_or_update", {
      ...policyParams,
      body: { properties: { value: "<policies/>" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_delete handler reports the deleted policy", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("policy_delete", { ...policyParams, ifMatch: '"etag-3"' });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      deleted: true,
      policyId: "policy",
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("policy_list_by_service and policy_get_entity_tag handlers work end to end", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/policies")
        ? json({ value: [], count: 0 })
        : new Response(null, { status: 200, headers: { ETag: '"e1"' } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const list = await server.callTool("policy_list_by_service", serviceParams);
    expect(list.isError).toBeUndefined();
    expect(JSON.parse(list.content[0]?.text ?? "{}")).toEqual({ value: [], count: 0 });
    const tag = await server.callTool("policy_get_entity_tag", policyParams);
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ etag: '"e1"' });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
