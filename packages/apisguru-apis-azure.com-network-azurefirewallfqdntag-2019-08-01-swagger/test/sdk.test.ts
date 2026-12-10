import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AZURE_FIREWALL_FQDN_TAGS_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type AzureFirewallFqdnTagListResult,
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

const sampleList: AzureFirewallFqdnTagListResult = {
  value: [
    {
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/azureFirewallFqdnTags/azfwfqdntag",
      name: "azfwfqdntag",
      type: "Microsoft.Network/azureFirewallFqdnTags",
      location: "West US",
      etag: "w/\\00000000-0000-0000-0000-000000000000\\",
      tags: { key1: "value1" },
      properties: { fqdnTagName: "azfwfqdntag", provisioningState: "Succeeded" },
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

  test("expandPath substitutes and encodes template parameters", () => {
    expect(expandPath(AZURE_FIREWALL_FQDN_TAGS_PATH, { subscriptionId: "sub id" })).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/azureFirewallFqdnTags"
    );
    expect(() => expandPath(AZURE_FIREWALL_FQDN_TAGS_PATH, {})).toThrow("Missing path parameter");
  });
});

describe("OrchidClient", () => {
  test("listAzureFirewallFqdnTags hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listAzureFirewallFqdnTags();
    expect(result.value?.[0]?.properties?.fqdnTagName).toBe("azfwfqdntag");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/azureFirewallFqdnTags"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("per-call params override client defaults and bearer auth is forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      subscriptionId: "default-sub",
      accessToken: "token-value",
      baseUrl: "https://example.test/",
    });
    await client.listAzureFirewallFqdnTags({ subscriptionId: "call-sub", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/subscriptions/call-sub/providers/Microsoft.Network/azureFirewallFqdnTags");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("requires a subscription id", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAzureFirewallFqdnTags()).rejects.toThrow("subscriptionId is required");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAzureFirewallFqdnTags()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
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
    await expect(
      client.listAzureFirewallFqdnTags({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("follows nextLink pagination and aggregates every tag", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ name: "second" }] })
        : json({ value: [{ name: "first" }], nextLink: "https://management.azure.com/next?page=2" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const tags = await client.listAllAzureFirewallFqdnTagsPaged();
    expect(tags.map((tag) => tag.name)).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
  });

  test("blocks cross-origin nextLink URLs", async () => {
    const { fetch } = mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.listAllAzureFirewallFqdnTagsPaged()).rejects.toThrow(
      "nextLink origin mismatch"
    );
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
      expect(tool.inputSchema.safeParse({ apiVersion: "not-a-date" }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "azure_firewall_fqdn_tags_list_all");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2019-08-01" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as AzureFirewallFqdnTagListResult;
    expect(parsed.value?.[0]?.properties?.provisioningState).toBe("Succeeded");
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("azure_firewall_fqdn_tags_list_all", { subscriptionId: "bad id!" });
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

  test("followNextLink option returns the aggregated tag array", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "only" }] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("azure_firewall_fqdn_tags_list_all", { followNextLink: true });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "[]") as { name?: string }[];
    expect(parsed[0]?.name).toBe("only");
  });
});
