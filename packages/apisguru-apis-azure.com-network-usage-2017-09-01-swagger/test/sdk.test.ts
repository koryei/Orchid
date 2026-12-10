import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkUsageClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UsagesListResult,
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
const USAGES_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/westus/usages`;

const PAGE: UsagesListResult = {
  value: [
    {
      currentValue: 8,
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/westus/usages/VirtualNetworks`,
      limit: 50,
      name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
      unit: "Count",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Usages_List");
  });
});

describe("NetworkUsageClient", () => {
  test("listUsages targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new NetworkUsageClient({ fetch, token: "secret-token" });
    const result = await client.listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(result).toEqual(PAGE);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(USAGES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("listUsages encodes spaced locations and honours a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2017-09-01-preview" });
    await client.listUsages({ subscriptionId: SUBSCRIPTION, location: "west us" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/west%20us/usages`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-09-01-preview");
  });

  test("listAllUsages follows nextLink across pages", async () => {
    const second = {
      value: [
        {
          currentValue: 1,
          limit: 100,
          name: { localizedValue: "Network Security Groups", value: "NetworkSecurityGroups" },
          unit: "Count" as const,
        },
      ],
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ ...PAGE, nextLink: `https://management.azure.com${USAGES_PATH}?$skiptoken=abc` })
        : json(second)
    );
    const client = new NetworkUsageClient({ fetch });
    const all = await client.listAllUsages({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(all).toHaveLength(2);
    expect(all[1]?.name.value).toBe("NetworkSecurityGroups");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("abc");
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new NetworkUsageClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" })).resolves.toEqual(PAGE);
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

  test("rejects path traversal, invalid locations, malformed JSON and cross-origin nextLink", async () => {
    const traversal = new NetworkUsageClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listUsages({ subscriptionId: "..", location: "westus" })
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(
      traversal.listUsages({ subscriptionId: SUBSCRIPTION, location: "west/us" })
    ).rejects.toThrow("Invalid location");

    const malformed = new NetworkUsageClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listUsages({ subscriptionId: SUBSCRIPTION, location: "westus" })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkUsageClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const hostile = new NetworkUsageClient({
      fetch: mockFetch(() => json({ ...PAGE, nextLink: "https://evil.test/steal" })).fetch,
    });
    await expect(
      hostile.listAllUsages({ subscriptionId: SUBSCRIPTION, location: "westus" })
    ).rejects.toThrow("URL origin mismatch");
  });

  test("aborts a request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new NetworkUsageClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.listUsages(
      { subscriptionId: SUBSCRIPTION, location: "westus" },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const entry of SDK_ENDPOINTS) {
      expect(covered.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usages_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new NetworkUsageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PAGE));
  });

  test("usages_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkUsageClient({ fetch }));
    const invalid = await server.callTool("usages_list", { subscriptionId: "", location: "westus" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list", { subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("usages_list_all flattens pages and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...PAGE, nextLink: `https://management.azure.com${USAGES_PATH}` }) : json({ value: [] })
    );
    const server = createMcpServer(new NetworkUsageClient({ fetch }));
    const result = await server.callTool("usages_list_all", { subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
    expect(calls).toHaveLength(2);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
