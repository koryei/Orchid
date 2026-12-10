import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  sanitizeHeaderValue,
  sanitizePathParam,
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const TAGS_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/azureFirewallFqdnTags`;

const SAMPLE_TAGS = {
  value: [
    {
      etag: "w/\\00000000-0000-0000-0000-000000000000\\",
      id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Network/azureFirewallFqdnTags/azfwfqdntag`,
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TAGS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listAll({ subscriptionId: SUBSCRIPTION });
    expect(result.value?.[0]?.properties?.fqdnTagName).toBe("azfwfqdntag");
    const call = calls[0];
    expect(call).toBeDefined();
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(TAGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("listAll honours a custom api-version and base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/prefix/" });
    await client.listAll({ subscriptionId: "sub1", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/prefix/subscriptions/sub1/providers/Microsoft.Network/azureFirewallFqdnTags");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("async access token provider is evaluated per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, getAccessToken: async () => "async-token" });
    await client.listAll({ subscriptionId: SUBSCRIPTION });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll({ subscriptionId: SUBSCRIPTION })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll({ subscriptionId: SUBSCRIPTION }).catch((err: unknown) => err);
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
    await expect(client.listAll({ subscriptionId: SUBSCRIPTION })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUBSCRIPTION })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")));
        }
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("listAllPaged follows nextLink within the same origin", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ name: "second" }] })
        : json({ value: [{ name: "first" }], nextLink: `https://management.azure.com${TAGS_PATH}?page=2` })
    );
    const client = new OrchidClient({ fetch });
    const names: string[] = [];
    for await (const tag of client.listAllPaged({ subscriptionId: SUBSCRIPTION })) {
      names.push(tag.name ?? "");
    }
    expect(names).toEqual(["first", "second"]);
    expect(calls).toHaveLength(2);
  });

  test("rejects unsafe path parameters and header injection", () => {
    const client = new OrchidClient();
    expect(() => client.listAll({ subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a/b")).toThrow("Unsafe path parameter");
    expect(() => sanitizeHeaderValue("ok\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(sanitizePathParam("abc-123_4.5")).toBe("abc-123_4.5");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION }).success).toBe(true);
    }
  });

  test("list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_TAGS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "azure_firewall_fqdn_tags_list_all");
    if (!tool) {
      throw new Error("list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { value?: unknown[] };
    expect(parsed.value).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("azure_firewall_fqdn_tags_list_all", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("azure_firewall_fqdn_tags_list_all", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
