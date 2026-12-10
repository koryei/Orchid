import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PublicIPPrefix,
  type PublicIPPrefixListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const PREFIX: PublicIPPrefix = {
  etag: 'W/"00000000-0000-0000-0000-00000000"',
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/test-ipprefix",
  location: "westus",
  name: "test-ipprefix",
  properties: {
    ipPrefix: "192.168.254.2/30",
    ipTags: [],
    prefixLength: 30,
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    resourceGuid: "00000000-0000-0000-0000-00000000",
  },
  sku: { name: "Standard" },
  type: "Microsoft.Network/publicIPPrefixes",
};

const PREFIX_LIST: PublicIPPrefixListResult = { value: [PREFIX] };

const PREFIX_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const PREFIX_ITEM_PATH = `${PREFIX_COLLECTION_PATH}/{publicIpPrefixName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes",
      `GET ${PREFIX_COLLECTION_PATH}`,
      `DELETE ${PREFIX_ITEM_PATH}`,
      `GET ${PREFIX_ITEM_PATH}`,
      `PATCH ${PREFIX_ITEM_PATH}`,
      `PUT ${PREFIX_ITEM_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("publicIPPrefixesListAll hits the subscription collection path", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPPrefixesListAll({ subscriptionId: "subid" });
    expect(result).toEqual(PREFIX_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/publicIPPrefixes");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("publicIPPrefixesList encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX_LIST));
    const client = createClient({ fetch });
    await client.publicIPPrefixesList({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/publicIPPrefixes"
    );
  });

  test("publicIPPrefixesGet forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.publicIPPrefixesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      expand: "publicIPAddresses",
    });
    expect(result).toEqual(PREFIX);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/test-ipprefix"
    );
    expect(url.searchParams.get("$expand")).toBe("publicIPAddresses");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("publicIPPrefixesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPPrefixesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      body: { location: "westus", properties: { prefixLength: 30 } },
    });
    expect(result.name).toBe("test-ipprefix");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { prefixLength: 30 },
    });
  });

  test("publicIPPrefixesUpdateTags issues PATCH with the tags payload", async () => {
    const tagged: PublicIPPrefix = { ...PREFIX, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPPrefixesUpdateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("publicIPPrefixesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.publicIPPrefixesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PREFIX)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.publicIPPrefixesGet({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        publicIpPrefixName: "test-ipprefix",
      })
    ).resolves.toEqual(PREFIX);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .publicIPPrefixesListAll({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.publicIPPrefixesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.publicIPPrefixesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/publicIPPrefixes")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.publicIPPrefixesList({ subscriptionId: "", resourceGroupName: "rg1" })
    ).toThrow("Missing required path parameter");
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
      client.publicIPPrefixesListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes");
    expect(keys).toContain(`PUT ${PREFIX_ITEM_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("public_ip_prefixes_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PREFIX_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_prefixes_list_all");
    if (!tool) {
      throw new Error("public_ip_prefixes_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PREFIX_LIST));
  });

  test("public_ip_prefixes_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("public_ip_prefixes_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("public_ip_prefixes_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("public_ip_prefixes_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_prefixes_delete");
    if (!tool) {
      throw new Error("public_ip_prefixes_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("server lists every tool and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PREFIX)).fetch }));
    expect(server.listTools()).toHaveLength(6);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
