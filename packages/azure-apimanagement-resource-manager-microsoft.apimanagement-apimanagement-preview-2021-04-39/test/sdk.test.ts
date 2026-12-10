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
  body: string | undefined;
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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("ApiVersionSet_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApiVersionSets sends api-version and OData paging params", async () => {
    const payload = { value: [{ name: "vs1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...SCOPE });
    const result = await client.listApiVersionSets({ filter: "name eq 'vs1'", top: 10, skip: 0 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/apiVersionSets"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'vs1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getApiVersionSet resolves the item path and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"tag-1\"" } })
    );
    const client = createClient({ fetch, ...SCOPE });
    const etag = await client.getApiVersionSetEntityTag({ versionSetId: "vs 1" });
    expect(etag).toBe("W/\"tag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/apiVersionSets/vs%201")).toBe(true);
  });

  test("getApiVersionSet decodes the contract body", async () => {
    const contract = { name: "vs1", properties: { versionHeaderName: "x-version" } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch, token: "tok", ...SCOPE });
    await expect(client.getApiVersionSet({ versionSetId: "vs1" })).resolves.toEqual(contract);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateApiVersionSet PUTs the body and If-Match header", async () => {
    const body = { properties: { displayName: "v1" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "vs1" }, 201));
    const client = new OrchidClient({ fetch, ...SCOPE });
    const created = await client.createOrUpdateApiVersionSet({
      versionSetId: "vs1",
      body,
      ifMatch: "W/\"tag-1\"",
    });
    expect(created.name).toBe("vs1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"tag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateApiVersionSet PATCHes with a required If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vs1" }));
    const client = new OrchidClient({ fetch, ...SCOPE });
    await client.updateApiVersionSet({
      versionSetId: "vs1",
      body: { properties: { displayName: "v2" } },
      ifMatch: "*",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("deleteApiVersionSet resolves on 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, ...SCOPE });
    await expect(client.deleteApiVersionSet({ versionSetId: "vs1", ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, ...SCOPE });
    await expect(client.listApiVersionSets()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, ...SCOPE });
    const error = await client.getApiVersionSet({ versionSetId: "vs1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, ...SCOPE });
    await expect(client.listApiVersionSets()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, ...SCOPE });
    await expect(client.listApiVersionSets()).rejects.toThrow("Malformed JSON response");
  });

  test("requires the scope path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listApiVersionSets()).rejects.toThrow(
      "subscriptionId, resourceGroupName and serviceName are required"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, ...SCOPE });
    await expect(client.listApiVersionSets({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, ...SCOPE });
    await expect(client.listApiVersionSets()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("api_version_set_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "vs1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, ...SCOPE }));
    const tool = tools.find((entry) => entry.name === "api_version_set_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"vs1\"}]}");
  });

  test("api_version_set_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE }));
    const invalid = await server.callTool("api_version_set_get", { versionSetId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_version_set_get", { versionSetId: "vs1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("api_version_set_update requires If-Match", async () => {
    const { fetch } = mockFetch(() => json({ name: "vs1" }));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE }));
    const result = await server.callTool("api_version_set_update", {
      versionSetId: "vs1",
      body: { properties: { displayName: "v2" } },
    });
    expect(result.isError).toBe(true);
  });

  test("api_version_set_delete handler executes and reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE }));
    const result = await server.callTool("api_version_set_delete", { versionSetId: "vs1", ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted vs1");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
