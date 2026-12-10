import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CustomerInsightsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Hub,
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
const RESOURCE_GROUP = "TestHubRG";
const HUB = "sdkTestHub";
const HUB_PARAMS = { resourceGroupName: RESOURCE_GROUP, hubName: HUB, subscriptionId: SUBSCRIPTION };
const HUB_BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.CustomerInsights/hubs`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(59);
    expect(new Set(keys).size).toBe(59);
    expect(keys).toContain("GET /providers/Microsoft.CustomerInsights/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/profiles/{profileName}/getEnrichingKpis"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/widgetTypes/{widgetTypeName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CustomerInsightsClient", () => {
  test("listHubsByResourceGroup targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: HUB, location: "East US" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CustomerInsightsClient({ fetch, token: "secret-token" });
    const result = await client.listHubsByResourceGroup(RESOURCE_GROUP, SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(HUB_BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateHub sends a JSON body and returns the created hub", async () => {
    const body: Hub = {
      location: "West US",
      properties: { hubBillingInfo: { skuName: "B0", minUnits: 1, maxUnits: 5 } },
    };
    const created = { ...body, name: HUB, id: `${HUB_BASE_PATH}/${HUB}` };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateHub(HUB_PARAMS, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${HUB_BASE_PATH}/${HUB}`);
  });

  test("updateHub uses PATCH, deleteHub resolves empty and listViews forwards userId", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: HUB })
        : call === 2
          ? new Response(null, { status: 204 })
          : json({ value: [] })
    );
    const client = createClient({ fetch });
    await expect(client.updateHub(HUB_PARAMS, { tags: { a: "b" } })).resolves.toEqual({ name: HUB });
    await expect(client.deleteHub(HUB_PARAMS)).resolves.toBeUndefined();
    await expect(client.listViews({ ...HUB_PARAMS, userId: "*" })).resolves.toEqual({ value: [] });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("userId")).toBe("*");
  });

  test("listInteractions forwards the locale-code query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listInteractions(HUB_PARAMS, { localeCode: "fr-fr" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("locale-code")).toBe("fr-fr");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const roles = { value: [{ name: "Admin" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(roles)
    );
    const client = new CustomerInsightsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRoles(HUB_PARAMS)).resolves.toEqual(roles);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new CustomerInsightsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new CustomerInsightsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getHub({ ...HUB_PARAMS, hubName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new CustomerInsightsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new CustomerInsightsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("hubs_get handler executes the SDK call and returns JSON text", async () => {
    const payload = { name: HUB, location: "East US" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new CustomerInsightsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hubs_get");
    if (!tool) {
      throw new Error("hubs_get tool missing");
    }
    const result = await tool.handler(HUB_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${HUB_BASE_PATH}/${HUB}`);
  });

  test("kpi_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new CustomerInsightsClient({ fetch }));
    const invalid = await server.callTool("kpi_get", { ...HUB_PARAMS, kpiName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("kpi_get", { ...HUB_PARAMS, kpiName: "kpiTest45453647" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("links_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const created = { id: "link-1", properties: { linkName: "linkTest4806" } };
    const { fetch, calls } = mockFetch(() => json(created, 200));
    const server = createMcpServer(new CustomerInsightsClient({ fetch }));
    const result = await server.callTool("links_create_or_update", {
      ...HUB_PARAMS,
      linkName: "linkTest4806",
      body: {
        properties: { sourceInteractionType: "i", targetProfileType: "p", participantPropertyReferences: [] },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { sourceInteractionType: "i", targetProfileType: "p", participantPropertyReferences: [] },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("views_list_by_hub requires userId and sends it as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new CustomerInsightsClient({ fetch }));
    const missing = await server.callTool("views_list_by_hub", HUB_PARAMS);
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("views_list_by_hub", { ...HUB_PARAMS, userId: "*" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("userId")).toBe("*");
  });
});
