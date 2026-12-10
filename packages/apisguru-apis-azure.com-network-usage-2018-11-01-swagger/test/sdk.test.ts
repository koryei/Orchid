import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkUsageClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Usage,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";

const SAMPLE: readonly Usage[] = [
  {
    currentValue: 8,
    id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/westus/usages/VirtualNetworks`,
    limit: 50,
    name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
    unit: "Count",
  },
  {
    currentValue: 3,
    id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/westus/usages/StaticPublicIPAddresses`,
    limit: 20,
    name: { localizedValue: "Static Public IP Addresses", value: "StaticPublicIPAddresses" },
    unit: "Count",
  },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkUsageClient", () => {
  test("listUsages targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: SAMPLE, nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkUsageClient({ fetch, token: "secret-token" });
    const result = await client.listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/westus/usages`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listUsages URL-encodes a spaced location and honours overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2018-11-01" });
    await client.listUsages({ subscriptionId: SUBSCRIPTION, location: "West US" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/West%20US/usages`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
  });

  test("listAllUsages follows nextLink until the last page", async () => {
    const secondPage = [SAMPLE[1]] as readonly Usage[];
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({
            value: [SAMPLE[0]],
            nextLink: `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/westus/usages?api-version=2018-11-01&page=2`,
          })
        : json({ value: secondPage })
    );
    const client = new NetworkUsageClient({ fetch });
    const all = await client.listAllUsages({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(all).toHaveLength(2);
    expect(all[1]?.name.value).toBe("StaticPublicIPAddresses");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: SAMPLE })
    );
    const client = new NetworkUsageClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" })
    ).resolves.toEqual({ value: SAMPLE });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkUsageClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin URLs", async () => {
    const traversal = new NetworkUsageClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listUsages({ subscriptionId: SUBSCRIPTION, location: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkUsageClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" })
    ).rejects.toThrow("Malformed JSON response");

    const crlf = new NetworkUsageClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(
      crlf.listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new NetworkUsageClient({ baseUrl: "ftp://example.test" }).buildUrl("/usages")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usages_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: SAMPLE }));
    const tools = createMcpTools(new NetworkUsageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: SAMPLE });
    expect(calls[0]?.method).toBe("GET");
  });

  test("usages_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkUsageClient({ fetch }));
    const invalid = await server.callTool("usages_list", { subscriptionId: "", location: "westus" });
    expect(invalid.isError).toBe(true);
    const badLocation = await server.callTool("usages_list", {
      subscriptionId: SUBSCRIPTION,
      location: "west/us",
    });
    expect(badLocation.isError).toBe(true);
    const failure = await server.callTool("usages_list", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
