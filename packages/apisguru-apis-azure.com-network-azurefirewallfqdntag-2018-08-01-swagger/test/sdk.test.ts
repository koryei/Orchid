import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags";

const SAMPLE = {
  value: [
    {
      etag: "w/0000",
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${LIST_ALL_PATH}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AzureFirewallFqdnTags_ListAll");
  });
});

describe("OrchidClient", () => {
  test("listAzureFirewallFqdnTags builds the subscription path and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.listAzureFirewallFqdnTags({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("azfwfqdntag");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/azureFirewallFqdnTags");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("honours an explicit apiVersion and custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.listAzureFirewallFqdnTags({ subscriptionId: "abc", apiVersion: "2019-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/subscriptions/abc/providers/Microsoft.Network/azureFirewallFqdnTags");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("rejects path traversal in subscriptionId", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAzureFirewallFqdnTags({ subscriptionId: "../../etc/passwd" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("follows nextLink pagination and collects every tag", async () => {
    const { fetch, calls } = mockFetch((url, _init, call) => {
      if (call === 1) {
        return json({ value: [{ name: "a" }], nextLink: "https://management.azure.com/next-page?page=2" });
      }
      expect(url.pathname).toBe("/next-page");
      return json({ value: [{ name: "b" }] });
    });
    const client = new OrchidClient({ fetch });
    const tags = await client.listAllAzureFirewallFqdnTags({ subscriptionId: "subid" });
    expect(tags.map((t) => t.name)).toEqual(["a", "b"]);
    expect(calls).toHaveLength(2);
  });

  test("rejects cross-origin nextLink (SSRF)", async () => {
    const { fetch } = mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAllAzureFirewallFqdnTags({ subscriptionId: "subid" })).rejects.toThrow(
      "origin mismatch"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAzureFirewallFqdnTags({ subscriptionId: "subid" })).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAzureFirewallFqdnTags({ subscriptionId: "subid" }).catch((err: unknown) => err);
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
    await expect(client.listAzureFirewallFqdnTags({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAzureFirewallFqdnTags({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAzureFirewallFqdnTags({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header values", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    return expect(client.listAzureFirewallFqdnTags({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${LIST_ALL_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "../evil" }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
    expect(calls).toHaveLength(1);
  });

  test("handler follows pagination when asked", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "a" }], nextLink: "https://management.azure.com/p2" }) : json({ value: [{ name: "b" }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("azure_firewall_fqdn_tags_list_all", {
      subscriptionId: "subid",
      followNextLink: true,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([{ name: "a" }, { name: "b" }]);
    expect(calls).toHaveLength(2);
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("azure_firewall_fqdn_tags_list_all", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_firewall_fqdn_tags_list_all", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toContain("azurefirewallfqdntag");
  });
});
