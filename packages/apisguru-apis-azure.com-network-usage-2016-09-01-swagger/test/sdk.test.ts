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
const LOCATION = "westus";
const USAGES_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/usages`;

const usagesPayload: UsagesListResult = {
  value: [
    {
      currentValue: 1,
      limit: 10,
      name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
      unit: "Count",
    },
  ],
  nextLink: "https://management.azure.com/next",
};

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
    const { fetch, calls } = mockFetch(() => json(usagesPayload));
    const client = new NetworkUsageClient({ fetch, token: "secret-token" });
    const result = await client.listUsages(SUBSCRIPTION, { location: LOCATION });
    expect(result).toEqual(usagesPayload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(USAGES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listUsages forwards apiVersion override and skipToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listUsages(SUBSCRIPTION, {
      location: LOCATION,
      apiVersion: "2020-01-01",
      skipToken: "tok",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("$skipToken")).toBe("tok");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(usagesPayload)
    );
    const client = new NetworkUsageClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsages(SUBSCRIPTION, { location: LOCATION })).resolves.toEqual(usagesPayload);
    expect(flaky.calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 persists", async () => {
    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkUsageClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listUsages(SUBSCRIPTION, { location: LOCATION }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new NetworkUsageClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listUsages("..", { location: LOCATION })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.listUsages(SUBSCRIPTION, { location: "." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkUsageClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listUsages(SUBSCRIPTION, { location: LOCATION })).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new NetworkUsageClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in token and requires path parameters", async () => {
    const client = new NetworkUsageClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "abc\r\nX-Injected: 1",
    });
    await expect(client.listUsages(SUBSCRIPTION, { location: LOCATION })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const plain = new NetworkUsageClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(plain.listUsages(SUBSCRIPTION, { location: "" })).rejects.toThrow(
      "Missing path parameter: location"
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
    const { fetch, calls } = mockFetch(() => json(usagesPayload));
    const tools = createMcpTools(new NetworkUsageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(usagesPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(USAGES_PATH);
  });

  test("usages_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkUsageClient({ fetch }));
    const invalid = await server.callTool("usages_list", { subscriptionId: SUBSCRIPTION, location: "bad location!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("listTools enumerates the catalogue and unknown tools fail", async () => {
    const server = createMcpServer(createClient());
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("usages_list");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
