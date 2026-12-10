import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { API_VERSION, CAPABILITIES_PATH, LOCATION, LOCATION_CAPABILITIES, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(`${SDK_ENDPOINTS[0]?.method} ${SDK_ENDPOINTS[0]?.path}`).toBe(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities`
    );
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Capabilities_ListByLocation");
  });
});

describe("OrchidClient", () => {
  test("listByLocation interpolates path parameters and sends api-version plus bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_CAPABILITIES));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByLocation({ locationName: LOCATION });
    expect(result.name).toBe("North Europe");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CAPABILITIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.url.searchParams.has("include")).toBe(false);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listByLocation forwards the include filter and a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_CAPABILITIES));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    await client.listByLocation(
      { locationName: LOCATION, include: "supportedEditions" },
      { apiVersion: "2017-10-01-preview-preview" }
    );
    expect(calls[0]?.url.searchParams.get("include")).toBe("supportedEditions");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-10-01-preview-preview");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(LOCATION_CAPABILITIES)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByLocation({ locationName: LOCATION });
    expect(result.status).toBe("Available");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByLocation({ locationName: LOCATION }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InvalidLocation" }, 400));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.listByLocation({ locationName: LOCATION })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByLocation({ locationName: LOCATION })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const template = "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities";
    expect(() => client.buildUrl(template, { locationName: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(template, { locationName: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(template, { locationName: "" })).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl(template, { locationName: LOCATION })).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByLocation({ locationName: LOCATION }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_CAPABILITIES));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listByLocation({ locationName: LOCATION });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: SUB_ID }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("capabilities_list_by_location handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_CAPABILITIES));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "capabilities_list_by_location");
    if (!tool) {
      throw new Error("capabilities_list_by_location tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, locationName: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOCATION_CAPABILITIES));
    expect(calls[0]?.url.pathname).toBe(CAPABILITIES_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "SubscriptionNotFound" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("capabilities_list_by_location", {
      subscriptionId: SUB_ID,
      locationName: "not a location!",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("capabilities_list_by_location", {
      subscriptionId: SUB_ID,
      locationName: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("capabilities_list_by_location");
  });
});
