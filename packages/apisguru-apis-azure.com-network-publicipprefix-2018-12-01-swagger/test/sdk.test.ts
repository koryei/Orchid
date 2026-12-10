import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PublicIPPrefix,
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

const PREFIX: PublicIPPrefix = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/test-ipprefix",
  location: "westus",
  name: "test-ipprefix",
  properties: { ipPrefix: "192.168.254.2/30", prefixLength: 30, publicIPAddressVersion: "IPv4" },
  sku: { name: "Standard" },
  type: "Microsoft.Network/publicIPPrefixes",
};

const PREFIX_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const PREFIX_ITEM = `${PREFIX_BASE}/{publicIpPrefixName}`;
const SUBSCRIPTION_LIST = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SUBSCRIPTION_LIST}`,
      `GET ${PREFIX_BASE}`,
      `DELETE ${PREFIX_ITEM}`,
      `GET ${PREFIX_ITEM}`,
      `PATCH ${PREFIX_ITEM}`,
      `PUT ${PREFIX_ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PREFIX], nextLink: "next" }));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.listAll({ subscriptionId: "subid" });
    expect(result.value).toEqual([PREFIX]);
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/publicIPPrefixes");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("list encodes resource group segments and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.list({ subscriptionId: "sub id", resourceGroupName: "rg/1", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/publicIPPrefixes"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("get forwards $expand and path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      expand: "properties",
    });
    expect(result.name).toBe("test-ipprefix");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/test-ipprefix"
    );
    expect(url.searchParams.get("$expand")).toBe("properties");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      body: { location: "westus", properties: { prefixLength: 30 } },
    });
    expect(created).toEqual(PREFIX);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { prefixLength: 30 },
    });
  });

  test("updateTags sends a PATCH with the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...PREFIX, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("remove accepts 202 and 204 empty responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.remove({ subscriptionId: "subid", resourceGroupName: "rg1", publicIpPrefixName: "p" })
    ).resolves.toBeUndefined();
    await expect(
      client.remove({ subscriptionId: "subid", resourceGroupName: "rg1", publicIpPrefixName: "p" })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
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
    await expect(client.listAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: "subid" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: "subid" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and empty path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/publicIPPrefixes")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://example.test/" }).buildUrl("publicIPPrefixes")).not.toThrow();
    const { fetch } = mockFetch(() => json({}));
    const scoped = new OrchidClient({ fetch });
    await expect(scoped.listAll({ subscriptionId: "" })).rejects.toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${SUBSCRIPTION_LIST}`,
      `GET ${PREFIX_BASE}`,
      `GET ${PREFIX_ITEM}`,
      `DELETE ${PREFIX_ITEM}`,
      `PATCH ${PREFIX_ITEM}`,
      `PUT ${PREFIX_ITEM}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and serializes the result", async () => {
    const { fetch } = mockFetch(() => json(PREFIX));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "public_ip_prefixes_get");
    if (!tool) {
      throw new Error("public_ip_prefixes_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PREFIX);
  });

  test("create_or_update maps flat input into the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("public_ip_prefixes_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      location: "westus",
      prefixLength: 30,
      publicIPAddressVersion: "IPv4",
      skuName: "Standard",
      zones: ["1"],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      zones: ["1"],
      properties: { prefixLength: 30, publicIPAddressVersion: "IPv4" },
      sku: { name: "Standard" },
    });
  });

  test("delete returns a deleted marker and validates its input", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("public_ip_prefixes_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "p",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe('{"deleted":true}');
    const invalid = await server.callTool("public_ip_prefixes_delete", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("public_ip_prefixes_update_tags", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      publicIpPrefixName: "p",
      tags: { a: "b" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe("apisguru-apis-azure.com-network-publicipprefix-2018-12-01-swagger");
  });
});
