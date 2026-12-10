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

const PREFIXES_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";
const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const PREFIX_TEMPLATE = `${GROUP_TEMPLATE}/{publicIpPrefixName}`;

const PREFIXES = "/subscriptions/subid/providers/Microsoft.Network/publicIPPrefixes";
const GROUP = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes";
const PREFIX = `${GROUP}/test-ipprefix`;

const PREFIX_BODY = {
  id: PREFIX,
  name: "test-ipprefix",
  location: "westus",
  properties: { ipPrefix: "192.168.254.2/30", prefixLength: 30, provisioningState: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${PREFIXES_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}`,
      `DELETE ${PREFIX_TEMPLATE}`,
      `GET ${PREFIX_TEMPLATE}`,
      `PATCH ${PREFIX_TEMPLATE}`,
      `PUT ${PREFIX_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllPublicIpPrefixes hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PREFIX_BODY] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token" });
    const result = await client.listAllPublicIpPrefixes();
    expect(result.value).toEqual([PREFIX_BODY]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PREFIXES);
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPublicIpPrefixes encodes the resource group and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid", apiVersion: "2020-01-01" });
    await client.listPublicIpPrefixes({ resourceGroupName: "rg 1/x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201%2Fx/providers/Microsoft.Network/publicIPPrefixes"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getPublicIpPrefix sends $expand when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX_BODY));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.getPublicIpPrefix({
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      expand: "publicIPAddresses",
    });
    expect(result.name).toBe("test-ipprefix");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PREFIX);
    expect(url.searchParams.get("$expand")).toBe("publicIPAddresses");
  });

  test("createOrUpdatePublicIpPrefix PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PREFIX_BODY, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.createOrUpdatePublicIpPrefix({
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      body: { location: "westus", properties: { prefixLength: 30 } },
    });
    expect(result.id).toBe(PREFIX);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { prefixLength: 30 },
    });
  });

  test("updatePublicIpPrefixTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...PREFIX_BODY, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.updatePublicIpPrefixTags({
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deletePublicIpPrefix resolves on 202 and follows the long-running operation", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === PREFIX
        ? new Response(null, {
            status: 202,
            headers: { Location: "https://management.azure.com/operations/op1" },
          })
        : json({ properties: { provisioningState: "Succeeded" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    await expect(
      client.deletePublicIpPrefix({ resourceGroupName: "rg1", publicIpPrefixName: "test-ipprefix" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.url).toBe("https://management.azure.com/operations/op1");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    await expect(client.listAllPublicIpPrefixes()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listAllPublicIpPrefixes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.listAllPublicIpPrefixes()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listAllPublicIpPrefixes()).rejects.toThrow("subscriptionId");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("blocks long-running operation polling on a foreign origin", async () => {
    const { fetch } = mockFetch(() =>
      json({ properties: { provisioningState: "Updating" } }, 202, {
        Location: "https://evil.example.com/operations/op1",
      })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    await expect(
      client.createOrUpdatePublicIpPrefix({
        resourceGroupName: "rg1",
        publicIpPrefixName: "test-ipprefix",
        body: { location: "westus" },
      })
    ).rejects.toThrow("SSRF blocked");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: "subid",
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(client.listAllPublicIpPrefixes()).rejects.toThrow("CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listAllPublicIpPrefixes({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${PREFIXES_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}`,
      `GET ${PREFIX_TEMPLATE}`,
      `PUT ${PREFIX_TEMPLATE}`,
      `PATCH ${PREFIX_TEMPLATE}`,
      `DELETE ${PREFIX_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [PREFIX_BODY] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "public_ip_prefixes_list");
    if (!tool) {
      throw new Error("public_ip_prefixes_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [PREFIX_BODY] });
  });

  test("get tool handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("public_ip_prefixes_get", { resourceGroupName: "rg1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("public_ip_prefixes_get", {
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete and update handlers route to the right HTTP verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PREFIX_BODY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const deleted = await server.callTool("public_ip_prefixes_delete", {
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const updated = await server.callTool("public_ip_prefixes_update_tags", {
      resourceGroupName: "rg1",
      publicIpPrefixName: "test-ipprefix",
      body: { tags: { env: "test" } },
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
