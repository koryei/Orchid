import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

const PREFIX_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}";

const prefix = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/test-ipprefix",
  location: "westus",
  name: "test-ipprefix",
  properties: {
    ipPrefix: "192.168.254.2/30",
    prefixLength: 30,
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4" as const,
  },
  sku: { name: "Standard" as const },
  type: "Microsoft.Network/publicIPPrefixes",
};

const scope = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  publicIpPrefixName: "test-ipprefix",
};

const prefixPath =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/test-ipprefix";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes"
    );
    expect(keys).toContain(`DELETE ${PREFIX_TEMPLATE}`);
    expect(keys).toContain(`GET ${PREFIX_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${PREFIX_TEMPLATE}`);
    expect(keys).toContain(`PUT ${PREFIX_TEMPLATE}`);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "PublicIPPrefixes_ListAll",
      "PublicIPPrefixes_List",
      "PublicIPPrefixes_Delete",
      "PublicIPPrefixes_Get",
      "PublicIPPrefixes_UpdateTags",
      "PublicIPPrefixes_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listAllPublicIpPrefixes hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [prefix] }));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const result = await client.listAllPublicIpPrefixes({ subscriptionId: "subid" });
    expect(result.value).toEqual([prefix]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/publicIPPrefixes");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPublicIpPrefixes encodes the resource group and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch });
    const result = await client.listPublicIpPrefixes({
      subscriptionId: "subid",
      resourceGroupName: "rg 1",
      apiVersion: "2020-01-01",
    });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/publicIPPrefixes"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getPublicIpPrefix forwards $expand and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(prefix));
    const client = new OrchidClient({ fetch });
    const result = await client.getPublicIpPrefix({ ...scope, expand: "properties" });
    expect(result.name).toBe("test-ipprefix");
    expect(result.sku).toEqual({ name: "Standard" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(prefixPath);
    expect(url.searchParams.get("$expand")).toBe("properties");
  });

  test("createOrUpdatePublicIpPrefix sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(prefix, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePublicIpPrefix({
      ...scope,
      body: { location: "westus", properties: { prefixLength: 30 } },
    });
    expect(result.id).toBe(prefix.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { prefixLength: 30 },
    });
  });

  test("updatePublicIpPrefixTags patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...prefix, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updatePublicIpPrefixTags({
      ...scope,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deletePublicIpPrefix resolves on 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.deletePublicIpPrefix(scope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(prefixPath);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(prefix)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPublicIpPrefix(scope)).resolves.toEqual(prefix);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listAllPublicIpPrefixes({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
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
    await expect(client.listAllPublicIpPrefixes({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllPublicIpPrefixes({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAllPublicIpPrefixes({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks SSRF by rejecting non-HTTP base URLs and path traversal", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() =>
      expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "../.." })
    ).toThrow("Invalid path parameter");
    expect(() =>
      expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "subid" })
    ).not.toThrow();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nInjected: 1" } });
    await expect(client.listAllPublicIpPrefixes({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json({ value: [prefix] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_prefixes_list_all");
    if (!tool) {
      throw new Error("public_ip_prefixes_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [prefix] });
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("public_ip_prefixes_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_prefixes_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handler reports a null body on success", async () => {
    const { fetch } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("public_ip_prefixes_delete", scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
