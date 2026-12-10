import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AZURE_FIREWALL_FQDN_TAGS_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, summarizeTags } from "../src/mcp";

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

const SAMPLE = {
  value: [
    {
      etag: "w/\\00000000-0000-0000-0000-000000000000\\",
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
      `GET ${AZURE_FIREWALL_FQDN_TAGS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("AzureFirewallFqdnTags_ListAll");
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription path with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.listAll({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("azfwfqdntag");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/azureFirewallFqdnTags");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAll forwards an explicit api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2019-06-01" });
    await client.listAll({ subscriptionId: "abc", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("listAll sends the bearer token from authToken and getAccessToken", async () => {
    const staticCall = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch: staticCall.fetch, authToken: "Bearer static-token" }).listAll({
      subscriptionId: "subid",
    });
    expect(staticCall.calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");

    const dynamicCall = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch: dynamicCall.fetch, getAccessToken: () => "Bearer dynamic-token" }).listAll({
      subscriptionId: "subid",
    });
    expect(dynamicCall.calls[0]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAll({ subscriptionId: "subid" });
    expect(result.value).toHaveLength(1);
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
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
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

  test("rejects cross-origin base URLs and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(AZURE_FIREWALL_FQDN_TAGS_PATH, { subscriptionId: "subid" })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() => safe.buildUrl(AZURE_FIREWALL_FQDN_TAGS_PATH, { subscriptionId: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl(AZURE_FIREWALL_FQDN_TAGS_PATH, {})).toThrow("Missing required path parameter");
  });

  test("listAllPaged follows nextLink across pages", async () => {
    const nextLink = "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/azureFirewallFqdnTags?page=2";
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ name: "second" }] })
        : json({ value: [{ name: "first" }], nextLink })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllPaged({ subscriptionId: "subid" });
    expect(all.map((t) => t.name)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${AZURE_FIREWALL_FQDN_TAGS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "subid" }).success).toBe(true);
    }
  });

  test("list_all handler executes the SDK call and summarises tags", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewall_fqdn_tags_list_all");
    if (!tool) {
      throw new Error("azure_firewall_fqdn_tags_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    const summary = JSON.parse(result.content[0]?.text ?? "{}");
    expect(summary.count).toBe(1);
    expect(summary.tags[0].fqdnTagName).toBe("azfwfqdntag");
    expect(summary.nextLink).toBeNull();
  });

  test("list_all handler follows nextLink when requested", async () => {
    const nextLink = "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/azureFirewallFqdnTags?page=2";
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2" ? json({ value: [{ name: "second" }] }) : json({ value: [{ name: "first" }], nextLink })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("azure_firewall_fqdn_tags_list_all", {
      subscriptionId: "subid",
      followNextLink: true,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]").map((t: { name: string }) => t.name)).toEqual([
      "first",
      "second",
    ]);
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("azure_firewall_fqdn_tags_list_all", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_firewall_fqdn_tags_list_all", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });

  test("summarizeTags tolerates missing optional fields", () => {
    const summary = summarizeTags({ value: [{ name: "only-name" }] });
    expect(summary.count).toBe(1);
    expect(summary.tags[0]).toEqual({ name: "only-name", fqdnTagName: "", provisioningState: "", location: "" });
    expect(summarizeTags({}).count).toBe(0);
  });
});
