import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};
const policyScope = { ...scope, policyId: "policy" };
const servicePath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policies";
const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const policyTemplate = `${serviceTemplate}/{policyId}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${serviceTemplate}`,
      `HEAD ${policyTemplate}`,
      `GET ${policyTemplate}`,
      `PUT ${policyTemplate}`,
      `DELETE ${policyTemplate}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPolicies hits the collection path with api-version and paging params", async () => {
    const payload = { value: [{ id: "p1", name: "policy" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listPolicies(scope, { filter: "name eq 'policy'", top: 10 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(servicePath);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'policy'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPolicies follows a nextLink continuation", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listPolicies(scope, {
      nextLink: `https://management.azure.com${servicePath}?api-version=2022-09-01-preview&$skiptoken=abc`,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(servicePath);
    expect(url.searchParams.get("$skiptoken")).toBe("abc");
  });

  test("getPolicyEntityTag returns the ETag header via HEAD", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"etag-1"' } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getPolicyEntityTag(policyScope);
    expect(result).toEqual({ etag: '"etag-1"' });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePath}/policy`);
  });

  test("getPolicy forwards the export format", async () => {
    const contract = { id: "p1", properties: { value: "<policies/>", format: "xml" } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    const result = await client.getPolicy({ ...policyScope, format: "rawxml" });
    expect(result).toEqual(contract);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("format")).toBe("rawxml");
  });

  test("createOrUpdatePolicy sends the JSON body and If-Match header", async () => {
    const body = { properties: { value: "<policies/>" } };
    const { fetch, calls } = mockFetch(() => json({ id: "p1", ...body }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePolicy({ ...policyScope, body, ifMatch: "*" });
    expect(result.id).toBe("p1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deletePolicy resolves on 204 and requires If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deletePolicy({ ...policyScope, ifMatch: '"etag-1"' })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicies(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPolicy(policyScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPolicies(scope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPolicy(policyScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPolicy({ ...policyScope, signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin nextLinks", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/policies")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listPolicies(scope, { nextLink: "https://evil.test/steal?api-version=1" })
    ).rejects.toThrow("origin mismatch");
  });

  test("blocks path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getPolicyEntityTag({ ...scope, policyId: "../secrets" })).rejects.toThrow(
      "traversal blocked"
    );
    await expect(client.getPolicy({ ...scope, policyId: "a/b" })).rejects.toThrow("traversal blocked");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 0,
      accessToken: "token\r\nX-Injected: 1",
    });
    await expect(client.listPolicies(scope)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${serviceTemplate}`,
      `HEAD ${policyTemplate}`,
      `GET ${policyTemplate}`,
      `PUT ${policyTemplate}`,
      `DELETE ${policyTemplate}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_policies handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "p1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_policies");
    if (!tool) {
      throw new Error("list_policies tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"id":"p1"}]}');
  });

  test("get_policy validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_policy", { ...policyScope, format: "pdf" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_policy", policyScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update and delete handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 200 })
        : json({ id: "p1", properties: { value: "<policies/>" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const put = await server.callTool("create_or_update_policy", {
      ...policyScope,
      body: { properties: { value: "<policies/>" } },
    });
    expect(put.isError).toBeUndefined();
    const del = await server.callTool("delete_policy", { ...policyScope, ifMatch: "*" });
    expect(del.isError).toBeUndefined();
    expect(del.content[0]?.text).toBe('{"deleted":true}');
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
