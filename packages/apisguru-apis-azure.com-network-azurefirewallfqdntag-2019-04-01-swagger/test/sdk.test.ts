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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const TAG_LIST = {
  value: [
    {
      etag: 'w/"0000"',
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/azureFirewallFqdnTags/azfwfqdntag",
      location: "West US",
      name: "azfwfqdntag",
      properties: { fqdnTagName: "azfwfqdntag", provisioningState: "Succeeded" },
      tags: { key1: "value1" },
      type: "Microsoft.Network/azureFirewallFqdnTags",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AzureFirewallFqdnTags_ListAll");
  });
});

describe("OrchidClient", () => {
  test("listAzureFirewallFqdnTags expands the subscription id and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listAzureFirewallFqdnTags();
    expect(result.value?.[0]?.name).toBe("azfwfqdntag");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/azureFirewallFqdnTags");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("per-call overrides take precedence over client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "client-sub", baseUrl: "https://example.test/" });
    await client.listAzureFirewallFqdnTags({ subscriptionId: "call-sub", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/call-sub/providers/Microsoft.Network/azureFirewallFqdnTags");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("requires a subscription id", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listAzureFirewallFqdnTags()).rejects.toThrow("subscriptionId is required");
  });

  test("listAllAzureFirewallFqdnTags follows nextLink pagination", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "a" }], nextLink: "https://management.azure.com/next?page=2" })
        : json({ value: [{ name: "b" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const tags = await client.listAllAzureFirewallFqdnTags();
    expect(tags.map((t) => t.name)).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAzureFirewallFqdnTags()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAzureFirewallFqdnTags().catch((err: unknown) => err);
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
    await expect(client.listAzureFirewallFqdnTags()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listAzureFirewallFqdnTags()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listAzureFirewallFqdnTags({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("Security hardening", () => {
  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("blocks CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: "subid",
      headers: { "X-Evil": "a\r\nInjected: 1" },
    });
    await expect(client.listAzureFirewallFqdnTags()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow(
      "Path traversal blocked"
    );
  });

  test("encodes reserved characters in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "a b/c" })).toBe(
      "/subscriptions/a%20b%2Fc"
    );
  });

  test("prototype keys are not treated as path parameters", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.expandPath("/x/{constructor}", {})).toThrow("Missing path parameter: constructor");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  test("tool handler flattens paginated results when followNextLink is set", async () => {
    const { fetch } = mockFetch(() => json(TAG_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("azure_firewall_fqdn_tags_list_all", { followNextLink: true });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "[]");
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed[0].name).toBe("azfwfqdntag");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("azure_firewall_fqdn_tags_list_all", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_firewall_fqdn_tags_list_all", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
