import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityLocationsClient,
  createClient,
  type FetchLike,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const LOCATION = "centralus";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityLocationsClient", () => {
  test("listLocations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [
        { id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}`, name: LOCATION },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SecurityLocationsClient({ fetch, token: "secret-token" });
    const result = await client.listLocations(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getLocation encodes the ascLocation segment and honours a custom base URL", async () => {
    const location = { name: LOCATION, properties: { homeRegionName: LOCATION } };
    const { fetch, calls } = mockFetch(() => json(location));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getLocation(SUBSCRIPTION, LOCATION);
    expect(result).toEqual(location);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: LOCATION }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SecurityLocationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SecurityLocationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getLocation(SUBSCRIPTION, LOCATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, invalid ids and cross-origin base URLs", async () => {
    const traversal = new SecurityLocationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getLocation(SUBSCRIPTION, "..")).rejects.toThrow("Path traversal segment rejected");
    await expect(traversal.listLocations("not-a-guid")).rejects.toThrow("Invalid subscriptionId");

    const malformed = new SecurityLocationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listLocations(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new SecurityLocationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new SecurityLocationsClient({ baseUrl: "https://example.test", headers: { "X-Bad": "a\r\nb" } })
    ).not.toThrow();
  });

  test("aborts an in-flight request through the caller signal", async () => {
    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")));
      });
    const client = new SecurityLocationsClient({ fetch: hanging, maxRetries: 0 });
    const pending = client.listLocations(SUBSCRIPTION, { signal: controller.signal });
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
    }
    const getTool = MCP_TOOLS.find((tool) => tool.name === "locations_get");
    expect(getTool?.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION }).success).toBe(false);
  });

  test("locations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: LOCATION }] }));
    const tools = createMcpTools(new SecurityLocationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "locations_list");
    if (!tool) {
      throw new Error("locations_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"centralus\"}]}");
  });

  test("locations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SecurityLocationsClient({ fetch }));
    const invalid = await server.callTool("locations_get", { subscriptionId: SUBSCRIPTION, ascLocation: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("locations_get", {
      subscriptionId: SUBSCRIPTION,
      ascLocation: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue lists both operations", async () => {
    const server = createMcpServer(new SecurityLocationsClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-azure.com-security-locations-2015-06-01-preview-swagger");
  });
});
