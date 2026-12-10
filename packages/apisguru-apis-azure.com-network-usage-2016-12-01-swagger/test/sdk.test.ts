import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkUsageClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Usage,
  type UsagesListResult,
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

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "westus";
const USAGES_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/usages`;

const USAGE: Usage = {
  unit: "Count",
  currentValue: 3,
  limit: 10,
  name: { value: "VirtualNetworks", localizedValue: "Virtual Networks" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Usages_List");
  });
});

describe("NetworkUsageClient", () => {
  test("listUsages targets the management host with api-version and decodes JSON", async () => {
    const payload: UsagesListResult = { value: [USAGE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkUsageClient({ fetch, token: "secret-token" });
    const result = await client.listUsages(SUBSCRIPTION, LOCATION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(USAGES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listUsages rejects an invalid location before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listUsages(SUBSCRIPTION, "west us/../x")).rejects.toThrow("Invalid location");
    await expect(client.listUsages("", LOCATION)).rejects.toThrow("Missing path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("listAllUsages follows nextLink across pages", async () => {
    const second: Usage = { unit: "Count", currentValue: 1, limit: 5, name: { value: "PublicIPAddresses" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [USAGE], nextLink: `https://management.azure.com${USAGES_PATH}?page=2` })
        : json({ value: [second] })
    );
    const client = new NetworkUsageClient({ fetch });
    const all = await client.listAllUsages(SUBSCRIPTION, LOCATION);
    expect(all).toHaveLength(2);
    expect(all[0]).toEqual(USAGE);
    expect(all[1]).toEqual(second);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("listAllUsages stops at maxPages and rejects cross-origin nextLink", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [USAGE], nextLink: `https://management.azure.com${USAGES_PATH}?page=2` })
    );
    const client = new NetworkUsageClient({ fetch });
    await expect(client.listAllUsages(SUBSCRIPTION, LOCATION, { maxPages: 1 })).rejects.toThrow(
      "Exceeded maxPages"
    );

    const hostile = mockFetch(() => json({ value: [], nextLink: "https://evil.example/steal" }));
    const guarded = new NetworkUsageClient({ fetch: hostile.fetch });
    await expect(guarded.listAllUsages(SUBSCRIPTION, LOCATION)).rejects.toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [USAGE] })
    );
    const client = new NetworkUsageClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsages(SUBSCRIPTION, LOCATION)).resolves.toEqual({ value: [USAGE] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkUsageClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listUsages(SUBSCRIPTION, LOCATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, unsupported protocols and CRLF header injection", async () => {
    const malformed = new NetworkUsageClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listUsages(SUBSCRIPTION, LOCATION)).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkUsageClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const injected = new NetworkUsageClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.listUsages(SUBSCRIPTION, LOCATION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts promptly on a pre-aborted or mid-flight signal", async () => {
    const client = new NetworkUsageClient({ fetch: hangingFetch(), maxRetries: 0 });

    const preAborted = new AbortController();
    preAborted.abort();
    await expect(
      client.listUsages(SUBSCRIPTION, LOCATION, { signal: preAborted.signal })
    ).rejects.toThrow("Request aborted");

    const midFlight = new AbortController();
    const pending = client.listUsages(SUBSCRIPTION, LOCATION, { signal: midFlight.signal });
    midFlight.abort();
    await expect(pending).rejects.toThrow("Request aborted");
  });

  test("times out a hanging request when no signal is supplied", async () => {
    const client = new NetworkUsageClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 });
    const error = await client.listUsages(SUBSCRIPTION, LOCATION).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = [...new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))];
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usages_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [USAGE] }));
    const tools = createMcpTools(new NetworkUsageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [USAGE] }));
  });

  test("usages_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkUsageClient({ fetch }));
    const invalid = await server.callTool("usages_list", {
      subscriptionId: SUBSCRIPTION,
      location: "bad location",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBeGreaterThanOrEqual(1);
  });

  test("usages_list_all handler paginates through nextLink", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [USAGE], nextLink: `https://management.azure.com${USAGES_PATH}?page=2` })
        : json({ value: [] })
    );
    const server = createMcpServer(new NetworkUsageClient({ fetch }));
    const result = await server.callTool("usages_list_all", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      maxPages: 5,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });
});
