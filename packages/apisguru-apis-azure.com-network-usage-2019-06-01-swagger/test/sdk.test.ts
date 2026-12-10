import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const USAGE_PATH = `/subscriptions/${SUB}/providers/Microsoft.Network/locations/westus/usages`;

const usageSample: Usage = {
  currentValue: 8,
  id: `${USAGE_PATH}/VirtualNetworks`,
  limit: 50,
  name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
  unit: "Count",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages"
    );
    expect(endpoint?.operationId).toBe("Usages_List");
  });
});

describe("OrchidClient.listUsages", () => {
  test("builds the Azure path with api-version and decodes the usage list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [usageSample] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listUsages({ subscriptionId: SUB, location: "westus" });
    expect(result.value).toEqual([usageSample]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(USAGE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes spaced locations and honours a per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.listUsages({ subscriptionId: SUB, location: "West US", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/root/subscriptions/${SUB}/providers/Microsoft.Network/locations/West%20US/usages`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token from token or getToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const staticClient = new OrchidClient({ fetch, token: "static-token" });
    await staticClient.listUsages({ subscriptionId: SUB, location: "westus" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    const dynamicClient = new OrchidClient({ fetch, getToken: async () => "refreshed-token" });
    await dynamicClient.listUsages({ subscriptionId: SUB, location: "westus" });
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer refreshed-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [usageSample] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listUsages({ subscriptionId: SUB, location: "westus" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsages({ subscriptionId: SUB, location: "westus" }).catch((err: unknown) => err);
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
    await expect(client.listUsages({ subscriptionId: SUB, location: "westus" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listUsages({ subscriptionId: SUB, location: "westus" })).rejects.toThrow(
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
      client.listUsages({ subscriptionId: SUB, location: "westus" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("follows nextLink pagination and refuses cross-origin links", async () => {
    const nextLink = `https://management.azure.com${USAGE_PATH}?api-version=2019-06-01&page=2`;
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ ...usageSample, name: { value: "PublicIPAddresses" } }] })
        : json({ value: [usageSample], nextLink })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllUsages({ subscriptionId: SUB, location: "westus" });
    expect(all).toHaveLength(2);
    expect(calls).toHaveLength(2);

    const hostile = mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" }));
    const hostileClient = new OrchidClient({ fetch: hostile.fetch });
    await expect(
      hostileClient.listAllUsages({ subscriptionId: SUB, location: "westus" })
    ).rejects.toThrow("SSRF blocked");
  });

  test("rejects unsafe path parameters and non-http protocols", async () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(SDK_ENDPOINTS[0]?.path ?? "", { subscriptionId: "../../secrets", location: "westus" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(SDK_ENDPOINTS[0]?.path ?? "", { location: "westus" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl(SDK_ENDPOINTS[0]?.path ?? "", { subscriptionId: SUB, location: "westus" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.listUsages({ subscriptionId: SUB, location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: SUB, location: "bad/location" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: SUB, location: "West US" }).success).toBe(true);
    }
  });

  test("usages_list handler executes the SDK call and serialises results", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [usageSample] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [usageSample] });
    expect(calls).toHaveLength(1);
  });

  test("usages_list reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("usages_list", { subscriptionId: "", location: "westus" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list", { subscriptionId: SUB, location: "westus" });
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
