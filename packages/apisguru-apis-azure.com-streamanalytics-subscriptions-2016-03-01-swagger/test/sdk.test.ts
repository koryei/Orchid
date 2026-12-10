import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StreamAnalyticsSubscriptionsClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SUBSCRIPTION = "56b5e0a9-b645-407d-99b0-c64f86013e3d";
const LOCATION = "West US";
const QUOTAS_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StreamAnalytics/locations/West%20US/quotas`;
const QUOTAS_PAYLOAD = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StreamAnalytics/locations/West US/quotas/StreamingUnits`,
      name: "StreamingUnits",
      properties: { currentCount: 0, maxCount: 200 },
      type: "Microsoft.StreamAnalytics/quotas",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.StreamAnalytics/locations/{location}/quotas",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Subscriptions_ListQuotas");
  });
});

describe("StreamAnalyticsSubscriptionsClient", () => {
  test("listQuotas targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTAS_PAYLOAD));
    const client = new StreamAnalyticsSubscriptionsClient({ fetch, token: "secret-token" });
    const result = await client.listQuotas({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result).toEqual(QUOTAS_PAYLOAD);
    expect(result.value?.[0]?.properties?.maxCount).toBe(200);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(QUOTAS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("listQuotas honours a per-call api-version override and a trailing-slash base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.listQuotas({
      subscriptionId: SUBSCRIPTION,
      location: "East US",
      apiVersion: "2016-03-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.StreamAnalytics/locations/East%20US/quotas`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-03-01-preview");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUOTAS_PAYLOAD)
    );
    const client = new StreamAnalyticsSubscriptionsClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(
      client.listQuotas({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).resolves.toEqual(QUOTAS_PAYLOAD);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new StreamAnalyticsSubscriptionsClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing
      .listQuotas({ subscriptionId: SUBSCRIPTION, location: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects missing path parameters, path traversal and malformed JSON", async () => {
    const client = new StreamAnalyticsSubscriptionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listQuotas({ subscriptionId: "", location: LOCATION })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
    await expect(client.listQuotas({ subscriptionId: SUBSCRIPTION, location: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new StreamAnalyticsSubscriptionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listQuotas({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks non-HTTP base URLs and keeps protocol-relative paths on the configured origin", () => {
    expect(() =>
      new StreamAnalyticsSubscriptionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")
    ).toThrow("Unsupported protocol");
    const client = new StreamAnalyticsSubscriptionsClient();
    expect(client.buildUrl("//evil.test/subscriptions").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("/quotas", { "api-version": "2016-03-01", empty: "" }).search).toBe(
      "?api-version=2016-03-01"
    );
  });

  test("rejects CRLF header injection and forwards custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new StreamAnalyticsSubscriptionsClient({
      fetch,
      headers: { "x-ms-client-request-id": "req-1" },
    });
    await client.listQuotas({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("req-1");

    const injected = new StreamAnalyticsSubscriptionsClient({
      fetch,
      token: "bad\r\nX-Injected: 1",
    });
    await expect(
      injected.listQuotas({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts the request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")), {
          once: true,
        });
      });
    const client = new StreamAnalyticsSubscriptionsClient({ fetch: hanging, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listQuotas(
      { subscriptionId: SUBSCRIPTION, location: LOCATION },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow("aborted by caller");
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
      expect(
        tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, location: LOCATION }).success
      ).toBe(true);
    }
  });

  test("subscriptions_list_quotas handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(QUOTAS_PAYLOAD));
    const tools = createMcpTools(new StreamAnalyticsSubscriptionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_list_quotas");
    if (!tool) {
      throw new Error("subscriptions_list_quotas tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(QUOTAS_PAYLOAD);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(QUOTAS_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new StreamAnalyticsSubscriptionsClient({ fetch }));
    const invalid = await server.callTool("subscriptions_list_quotas", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_list_quotas", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("default server lists the full tool catalogue and rejects unknown tools", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(1);
    expect(MCP_SERVER.listTools()[0]?.name).toBe("subscriptions_list_quotas");
    const unknown = await MCP_SERVER.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
