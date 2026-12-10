import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";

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

const SOLUTION = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/defaultresourcegroup-eus/providers/Microsoft.Security/locations/centralus/externalSecuritySolutions/aad_defaultworkspace-${SUBSCRIPTION_ID}-eus`,
  kind: "AAD",
  location: "eastus",
  name: `aad_defaultworkspace-${SUBSCRIPTION_ID}-eus`,
  properties: { connectivityState: "Discovered", deviceVendor: "Microsoft" },
  type: "Microsoft.Security/locations/externalSecuritySolutions",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExternalSecuritySolutions expands the subscription path and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [SOLUTION] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const page = await client.listExternalSecuritySolutions({ subscriptionId: SUBSCRIPTION_ID });
    expect(page.value?.[0]?.kind).toBe("AAD");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/externalSecuritySolutions`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listExternalSecuritySolutionsByHomeRegion encodes the location segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const page = await client.listExternalSecuritySolutionsByHomeRegion({
      subscriptionId: SUBSCRIPTION_ID,
      ascLocation: "central us",
      apiVersion: "2015-06-01-preview",
    });
    expect(page.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Security/locations/central%20us/ExternalSecuritySolutions`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("getExternalSecuritySolution fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SOLUTION));
    const client = new OrchidClient({ fetch });
    const solution = await client.getExternalSecuritySolution({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "defaultresourcegroup-eus",
      ascLocation: "centralus",
      externalSecuritySolutionsName: "aad_defaultworkspace-eus",
    });
    expect(solution.name).toBe(SOLUTION.name);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/defaultresourcegroup-eus/providers/Microsoft.Security/locations/centralus/ExternalSecuritySolutions/aad_defaultworkspace-eus`
    );
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      client.getExternalSecuritySolution({
        subscriptionId: SUBSCRIPTION_ID,
        resourceGroupName: "../other",
        ascLocation: "centralus",
        externalSecuritySolutionsName: "name",
      })
    ).toThrow("Invalid path parameter: resourceGroupName");
    expect(() => client.listExternalSecuritySolutions({ subscriptionId: "" })).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listExternalSecuritySolutions({ subscriptionId: SUBSCRIPTION_ID })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listExternalSecuritySolutionsByHomeRegion({ subscriptionId: SUBSCRIPTION_ID, ascLocation: "centralus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listExternalSecuritySolutions({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listExternalSecuritySolutions({ subscriptionId: SUBSCRIPTION_ID })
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
      client.listExternalSecuritySolutions({ subscriptionId: SUBSCRIPTION_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUBSCRIPTION_ID })).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      injected.listExternalSecuritySolutions({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SOLUTION] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "external_security_solutions_list");
    if (!tool) {
      throw new Error("external_security_solutions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"kind\":\"AAD\"");
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("external_security_solutions_get", {
      subscriptionId: "not-a-guid",
      resourceGroupName: "rg",
      ascLocation: "centralus",
      externalSecuritySolutionsName: "name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("external_security_solutions_get", {
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "rg",
      ascLocation: "centralus",
      externalSecuritySolutionsName: "name",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
