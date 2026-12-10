import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const base =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policyFragments";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}/listReferences",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByService sends api-version, auth header and OData query options", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "frag", properties: { value: "<xml/>" } }] })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listByService({ ...scope, filter: "name eq 'frag'", top: 5 });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(base);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'frag'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag returns the ETag response header", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } })
    );
    const client = new OrchidClient({ fetch });
    const etag = await client.getEntityTag({ ...scope, id: "frag" });
    expect(etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/frag`);
  });

  test("get forwards the content format query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "frag", properties: { value: "<xml/>" } }));
    const client = createClient({ fetch });
    const fragment = await client.get({ ...scope, id: "frag", format: "rawxml" });
    expect(fragment.name).toBe("frag");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("format")).toBe("rawxml");
  });

  test("createOrUpdate PUTs the body with optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "frag", properties: { value: "<xml/>" } }, 201)
    );
    const client = new OrchidClient({ fetch });
    const payload = { properties: { value: "<xml/>", description: "demo" } };
    await client.createOrUpdate({ ...scope, id: "frag", fragment: payload, ifMatch: "\"etag\"" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("delete requires If-Match and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete({ ...scope, id: "frag", ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("listReferences POSTs to the sub-resource with paging options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "/policies/p1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listReferences({ ...scope, id: "frag", skip: 2 });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${base}/frag/listReferences`);
    expect(url.searchParams.get("$skip")).toBe("2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByService(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByService(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get({ ...scope, id: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByService(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByService(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects dangerous base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/policyFragments")).toThrow("Unsupported protocol");
  });

  test("missing path parameters are rejected", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listByService({ ...scope, serviceName: "" })).rejects.toThrow(
      "Path parameter must not be empty"
    );
  });

  test("encodes path parameters instead of allowing traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.get({ ...scope, id: "../../secrets" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/..%2F..%2Fsecrets`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_fragment_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "frag" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_fragment_list_by_service");
    if (!tool) {
      throw new Error("policy_fragment_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"frag\"}]}");
  });

  test("delete handler reports success and validates its input", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("policy_fragment_delete", { ...scope, id: "frag", ifMatch: "*" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("ok");
    const invalid = await server.callTool("policy_fragment_delete", { ...scope, id: "frag" });
    expect(invalid.isError).toBe(true);
  });

  test("create_or_update handler surfaces HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("policy_fragment_create_or_update", {
      ...scope,
      id: "frag",
      fragment: { properties: { value: "<xml/>" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
