import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const CAPS_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/providers/Microsoft.Sql/locations/eastus2euap/capabilities";

const locationCaps = {
  name: "East US 2 EUAP",
  status: "Available",
  supportedServerVersions: [
    {
      name: "12.0",
      status: "Default",
      supportedEditions: [
        {
          name: "Standard",
          status: "Default",
          supportedServiceLevelObjectives: [
            { id: "f1173c43-91bd-4aaa-973c-54e79e15235b", name: "S0", status: "Default" },
          ],
        },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationId}/capabilities`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("capabilitiesListByLocation decodes JSON and hits the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json(locationCaps));
    const client = new OrchidClient({ fetch });
    const result = await client.capabilitiesListByLocation({
      subscriptionId: "00000000-1111-2222-3333-444444444444",
      locationId: "eastus2euap",
    });
    expect(result).toEqual(locationCaps as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CAPS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("honours a per-call apiVersion and custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/", apiVersion: "2014-04-01" });
    await client.capabilitiesListByLocation({
      subscriptionId: "sub",
      locationId: "westus",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/subscriptions/sub/providers/Microsoft.Sql/locations/westus/capabilities");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("URL-encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.capabilitiesListByLocation({ subscriptionId: "a/b", locationId: "c d" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/a%2Fb/providers/Microsoft.Sql/locations/c%20d/capabilities");
  });

  test("rejects empty path parameters before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.capabilitiesListByLocation({ subscriptionId: "", locationId: "westus" })).rejects.toThrow(
      "subscriptionId must not be empty"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(locationCaps)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.capabilitiesListByLocation({ subscriptionId: "sub", locationId: "westus" });
    expect(result.name).toBe("East US 2 EUAP");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .capabilitiesListByLocation({ subscriptionId: "sub", locationId: "westus" })
      .catch((err: unknown) => err);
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
    await expect(
      client.capabilitiesListByLocation({ subscriptionId: "sub", locationId: "westus" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.capabilitiesListByLocation({ subscriptionId: "sub", locationId: "westus" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.capabilitiesListByLocation(
        { subscriptionId: "sub", locationId: "westus" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationId}/capabilities`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s", locationId: "l" }).success).toBe(true);
    }
  });

  test("capabilities handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(locationCaps));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "capabilities_list_by_location");
    if (!tool) {
      throw new Error("capabilities_list_by_location tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", locationId: "eastus2euap" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(locationCaps as never);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("capabilities_list_by_location", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("capabilities_list_by_location", {
      subscriptionId: "sub",
      locationId: "westus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
