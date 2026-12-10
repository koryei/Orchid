import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

const SUB = "/subscriptions/subid";
const RG = "/resourceGroups/CrossConnection-SiliconValley";
const PROVIDER = "/providers/Microsoft.Network/expressRouteCrossConnections";
const CC = `${SUB}${RG}${PROVIDER}/ercc1`;
const PEER = `${CC}/peerings/AzurePrivatePeering`;

const SUB_TPL = "/subscriptions/{subscriptionId}";
const RG_TPL = `${SUB_TPL}/resourceGroups/{resourceGroupName}`;
const PROVIDER_TPL = `${RG_TPL}${PROVIDER}`;
const CC_TPL = `${PROVIDER_TPL}/{crossConnectionName}`;
const PEER_TPL = `${CC_TPL}/peerings/{peeringName}`;

const EXPECTED: string[] = [
  `GET ${SUB_TPL}${PROVIDER}`,
  `GET ${PROVIDER_TPL}`,
  `GET ${CC_TPL}`,
  `PATCH ${CC_TPL}`,
  `PUT ${CC_TPL}`,
  `GET ${CC_TPL}/peerings`,
  `DELETE ${PEER_TPL}`,
  `GET ${PEER_TPL}`,
  `PUT ${PEER_TPL}`,
  `POST ${PEER_TPL}/arpTables/{devicePath}`,
  `POST ${PEER_TPL}/routeTables/{devicePath}`,
  `POST ${PEER_TPL}/routeTablesSummary/{devicePath}`,
];

const SCOPE = {
  subscriptionId: "subid",
  resourceGroupName: "CrossConnection-SiliconValley",
  crossConnectionName: "ercc1",
};

const RG_SCOPE = { subscriptionId: "subid", resourceGroupName: "CrossConnection-SiliconValley" };
const PEERING_SCOPE = { ...SCOPE, peeringName: "AzurePrivatePeering" };
const DEVICE_SCOPE = { ...PEERING_SCOPE, devicePath: "primary" };

interface CrossConnectionPayload {
  name: string;
  properties: { bandwidthInMbps: number };
}

const CROSS_CONNECTION: CrossConnectionPayload = {
  name: "ercc1",
  properties: { bandwidthInMbps: 1000 },
};

interface PeeringPayload {
  name: string;
  properties: { vlanId: number; peeringType: string };
}

const PEERING: PeeringPayload = {
  name: "AzurePrivatePeering",
  properties: { vlanId: 200, peeringType: "AzurePrivatePeering" },
};

/** Minimal valid input for each MCP tool, keyed by operation id. */
const TOOL_INPUT: Record<string, Record<string, unknown>> = {
  ExpressRouteCrossConnections_List: { subscriptionId: "subid" },
  ExpressRouteCrossConnections_ListByResourceGroup: RG_SCOPE,
  ExpressRouteCrossConnections_Get: SCOPE,
  ExpressRouteCrossConnections_UpdateTags: { ...SCOPE, body: { tags: { tag1: "value1" } } },
  ExpressRouteCrossConnections_CreateOrUpdate: { ...SCOPE, body: CROSS_CONNECTION },
  ExpressRouteCrossConnectionPeerings_List: SCOPE,
  ExpressRouteCrossConnectionPeerings_Delete: PEERING_SCOPE,
  ExpressRouteCrossConnectionPeerings_Get: PEERING_SCOPE,
  ExpressRouteCrossConnectionPeerings_CreateOrUpdate: { ...PEERING_SCOPE, body: PEERING },
  ExpressRouteCrossConnections_ListArpTable: DEVICE_SCOPE,
  ExpressRouteCrossConnections_ListRoutesTable: DEVICE_SCOPE,
  ExpressRouteCrossConnections_ListRoutesTableSummary: DEVICE_SCOPE,
};

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS mirrors every OpenAPI operation from SDK_ENDPOINTS", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
  });

  test("every MCP tool has a strict Zod schema and an executable handler", () => {
    const failures: string[] = [];
    for (const [idx, tool] of MCP_TOOLS.entries()) {
      if (tool.inputSchema.safeParse({ unexpected: true }).success) {
        failures.push(`S${idx}`);
      }
      const valid = TOOL_INPUT[tool.operationId];
      if (!valid) {
        failures.push(`M${idx}`);
        continue;
      }
      const parsed = tool.inputSchema.safeParse(valid);
      if (!parsed.success) {
        const codes = parsed.error.issues.map((issue) => issue.code).join("+");
        failures.push(`V${idx}-${codes}`);
      }
      if (typeof tool.handler !== "function") {
        failures.push(`H${idx}`);
      }
    }
    expect(failures).toEqual([]);
  });

  test("MCP tool names are unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((name) => /^[a-z][a-z0-9_]*$/.test(name))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRouteCrossConnections targets the subscription collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listExpressRouteCrossConnections({ subscriptionId: "subid" });
    expect(result).toEqual({ value: [] });
    expect(calls.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SUB}${PROVIDER}`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup encodes the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CROSS_CONNECTION] }));
    const client = createClient({ fetch });
    const result = await client.listByResourceGroup(RG_SCOPE);
    expect(result.value).toEqual([CROSS_CONNECTION]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SUB}${RG}${PROVIDER}`);
  });

  test("getExpressRouteCrossConnection returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.getExpressRouteCrossConnection(SCOPE);
    expect(result).toEqual(CROSS_CONNECTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CC);
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateTags sends a PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CROSS_CONNECTION, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTags(SCOPE, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdate sends a PUT with the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate(SCOPE, CROSS_CONNECTION);
    expect(result).toEqual(CROSS_CONNECTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CROSS_CONNECTION);
  });

  test("listPeerings and getPeering address the peering collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PEERING] }));
    const client = new OrchidClient({ fetch });
    const list = await client.listPeerings(SCOPE);
    expect(list.value).toEqual([PEERING]);
    await client.getPeering(PEERING_SCOPE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CC}/peerings`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(PEER);
  });

  test("createOrUpdatePeering sends a PUT and deletePeering tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(PEERING) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdatePeering(PEERING_SCOPE, PEERING);
    expect(created).toEqual(PEERING);
    const deleted = await client.deletePeering(PEERING_SCOPE);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("diagnostic POST operations hit arp, route and summary tables", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/arpTables/primary")) {
        return json({ value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254" }] });
      }
      if (url.pathname.endsWith("/routeTablesSummary/primary")) {
        return json({ value: [{ asn: 65514, neighbor: "10.6.1.112", upDown: "1d14h" }] });
      }
      return json({ value: [{ network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 }] });
    });
    const client = new OrchidClient({ fetch });
    const arp = await client.listArpTable(DEVICE_SCOPE);
    expect(arp.value?.[0]?.ipAddress).toBe("192.116.14.254");
    const routes = await client.listRoutesTable(DEVICE_SCOPE);
    expect(routes.value?.[0]?.network).toBe("10.6.0.0/16");
    const summary = await client.listRoutesTableSummary(DEVICE_SCOPE);
    expect(summary.value?.[0]?.neighbor).toBe("10.6.1.112");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRouteCrossConnections({ subscriptionId: "subid" })).resolves.toEqual({
      value: [],
    });
    expect(calls.length).toBe(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPeerings(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls.length).toBe(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getExpressRouteCrossConnection(SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls.length).toBe(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPeerings(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.getExpressRouteCrossConnection({ ...SCOPE, crossConnectionName: "../../admin" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("blocks CRLF header injection and non-HTTP base URLs", async () => {
    const client = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(client.listPeerings(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/peerings")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPeerings(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("get handler executes the SDK call and formats the result", async () => {
    const { fetch } = mockFetch(() => json(CROSS_CONNECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CROSS_CONNECTION));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_cross_connections_get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tool reports removal and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 204 })).fetch })
    );
    const deleted = await server.callTool("express_route_cross_connection_peerings_delete", PEERING_SCOPE);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe(
      JSON.stringify({ deleted: true, peeringName: "AzurePrivatePeering" })
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(12);
  });
});
