import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCrossConnection,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "subid";
const RG = "CrossConnection-SiliconValley";
const NAME = "<circuitServiceKey>";
const PEERING = "AzurePrivatePeering";
const BASE = "/subscriptions/{subscriptionId}";
const GROUP = `${BASE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`;
const CONNECTION = `${GROUP}/{crossConnectionName}`;
const PEERING_PATH = `${CONNECTION}/peerings/{peeringName}`;

const CONNECTION_BODY: ExpressRouteCrossConnection = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCrossConnections/${NAME}`,
  location: "brazilsouth",
  name: NAME,
  type: "Microsoft.Network/expressRouteCrossConnections",
  properties: {
    bandwidthInMbps: 1000,
    peeringLocation: "SiliconValley",
    peerings: [],
    primaryAzurePort: "bvtazureixp01",
    provisioningState: "Enabled",
    sTag: 2,
    secondaryAzurePort: "bvtazureixp01",
    serviceProviderProvisioningState: "NotProvisioned",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        `GET ${BASE}/providers/Microsoft.Network/expressRouteCrossConnections`,
        `GET ${GROUP}`,
        `GET ${CONNECTION}`,
        `PATCH ${CONNECTION}`,
        `PUT ${CONNECTION}`,
        `GET ${CONNECTION}/peerings`,
        `DELETE ${PEERING_PATH}`,
        `GET ${PEERING_PATH}`,
        `PUT ${PEERING_PATH}`,
        `POST ${PEERING_PATH}/arpTables/{devicePath}`,
        `POST ${PEERING_PATH}/routeTables/{devicePath}`,
        `POST ${PEERING_PATH}/routeTablesSummary/{devicePath}`,
      ].sort()
    );
    expect(keys).toHaveLength(12);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCrossConnections hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONNECTION_BODY] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listCrossConnections({ subscriptionId: SUB });
    expect(result.value).toEqual([CONNECTION_BODY]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteCrossConnections`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listCrossConnectionsByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch });
    const result = await client.listCrossConnectionsByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.nextLink).toBe("https://next");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCrossConnections`
    );
  });

  test("getCrossConnection targets a single resource with a per-call api version", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION_BODY));
    const client = new OrchidClient({ fetch });
    const connection = await client.getCrossConnection(
      { subscriptionId: SUB, resourceGroupName: RG, crossConnectionName: NAME },
      { apiVersion: "2019-01-01" }
    );
    expect(connection.name).toBe(NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCrossConnections/${encodeURIComponent(NAME)}`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateCrossConnectionTags sends a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CONNECTION_BODY, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateCrossConnectionTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdateCrossConnection sends a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION_BODY));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateCrossConnection({
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      body: CONNECTION_BODY,
    });
    expect(result).toEqual(CONNECTION_BODY);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION_BODY);
  });

  test("peering operations use the peering path", async () => {
    const peering = { id: `${PEERING_PATH}`, name: PEERING, properties: { vlanId: 200 } };
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(peering)
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      peeringName: PEERING,
    };
    expect((await client.listPeerings(params)).value).toBeUndefined();
    expect((await client.getPeering(params)).name).toBe(PEERING);
    expect((await client.createOrUpdatePeering({ ...params, body: peering })).name).toBe(PEERING);
    await expect(client.deletePeering(params)).resolves.toBeUndefined();
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    const base = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCrossConnections/${encodeURIComponent(NAME)}/peerings`;
    expect(paths).toEqual([
      `GET ${base}`,
      `GET ${base}/${PEERING}`,
      `PUT ${base}/${PEERING}`,
      `DELETE ${base}/${PEERING}`,
    ]);
  });

  test("diagnostic POST operations encode the device path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("arpTables") ? { value: [{ age: 0, ipAddress: "192.116.14.254" }] } : { value: [{ network: "10.6.0.0/16" }] })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      peeringName: PEERING,
      devicePath: "primary",
    };
    const arp = await client.listArpTable(params);
    expect(arp.value?.[0]?.ipAddress).toBe("192.116.14.254");
    const routes = await client.listRoutesTable(params);
    expect(routes.value?.[0]?.network).toBe("10.6.0.0/16");
    await client.listRoutesTableSummary(params).catch(() => undefined);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCrossConnections/${encodeURIComponent(NAME)}/peerings/${PEERING}/arpTables/primary`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(CONNECTION_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getCrossConnection({ subscriptionId: SUB, resourceGroupName: RG, crossConnectionName: NAME })
    ).resolves.toEqual(CONNECTION_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCrossConnections({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCrossConnections({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCrossConnections({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listCrossConnectionsByResourceGroup({ subscriptionId: SUB, resourceGroupName: "../other" })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listCrossConnections({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence"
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
      client.listCrossConnections({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [CONNECTION_BODY] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      body: { properties: { sTag: "not-a-number" } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_cross_connections_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      body: CONNECTION_BODY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete peering handler returns a confirmation payload", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_cross_connection_peerings_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      peeringName: PEERING,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: PEERING });
  });

  test("arp table handler returns parsed entries", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ age: 0, interface: "Microsoft" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_cross_connections_list_arp_table", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: NAME,
      peeringName: PEERING,
      devicePath: "primary",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].interface).toBe("Microsoft");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
