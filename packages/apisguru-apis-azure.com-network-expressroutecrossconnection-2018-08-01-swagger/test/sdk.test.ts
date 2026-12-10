import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ARP_TABLE,
  CROSS_CONNECTION,
  CROSS_CONNECTION_LIST,
  CROSS_CONNECTION_NAME,
  CROSS_CONNECTION_PATH,
  DEVICE_PATH,
  PEERING,
  PEERING_LIST,
  PEERING_NAME,
  PEERING_PATH,
  RESOURCE_GROUP,
  ROUTE_TABLE,
  ROUTE_TABLE_SUMMARY,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SUBSCRIPTION_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections";
const RESOURCE_GROUP_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`;
const CROSS_CONNECTION_TEMPLATE = `${RESOURCE_GROUP_TEMPLATE}/{crossConnectionName}`;
const PEERING_TEMPLATE = `${CROSS_CONNECTION_TEMPLATE}/peerings/{peeringName}`;

const CROSS_CONNECTION_PARAMS = { resourceGroupName: RESOURCE_GROUP, crossConnectionName: CROSS_CONNECTION_NAME } as const;
const PEERING_PARAMS = { ...CROSS_CONNECTION_PARAMS, peeringName: PEERING_NAME } as const;
const DEVICE_PARAMS = { ...PEERING_PARAMS, devicePath: DEVICE_PATH } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SUBSCRIPTION_TEMPLATE}`,
      `GET ${RESOURCE_GROUP_TEMPLATE}`,
      `GET ${CROSS_CONNECTION_TEMPLATE}`,
      `PATCH ${CROSS_CONNECTION_TEMPLATE}`,
      `PUT ${CROSS_CONNECTION_TEMPLATE}`,
      `GET ${CROSS_CONNECTION_TEMPLATE}/peerings`,
      `DELETE ${PEERING_TEMPLATE}`,
      `GET ${PEERING_TEMPLATE}`,
      `PUT ${PEERING_TEMPLATE}`,
      `POST ${PEERING_TEMPLATE}/arpTables/{devicePath}`,
      `POST ${PEERING_TEMPLATE}/routeTables/{devicePath}`,
      `POST ${PEERING_TEMPLATE}/routeTablesSummary/{devicePath}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
  });
});

describe("OrchidClient", () => {
  test("listCrossConnections hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listCrossConnections();
    expect(result).toEqual(CROSS_CONNECTION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_TEMPLATE.replace("{subscriptionId}", SUB_ID));
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getCrossConnection and listCrossConnectionsByResourceGroup interpolate path parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith(CROSS_CONNECTION_NAME) ? CROSS_CONNECTION : CROSS_CONNECTION_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const found = await client.listCrossConnectionsByResourceGroup(RESOURCE_GROUP);
    expect(found.value?.[0]?.location).toBe("brazilsouth");
    const single = await client.getCrossConnection(CROSS_CONNECTION_PARAMS);
    expect(single.properties?.sTag).toBe(2);
    expect(calls[0]?.url.pathname).toBe(
      RESOURCE_GROUP_TEMPLATE.replace("{subscriptionId}", SUB_ID).replace("{resourceGroupName}", RESOURCE_GROUP)
    );
    expect(calls[1]?.url.pathname).toBe(CROSS_CONNECTION_PATH);
  });

  test("createOrUpdate sends the PUT body and updateTags sends PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? json({ ...CROSS_CONNECTION, tags: { tag2: "value2" } }) : json(CROSS_CONNECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdate(CROSS_CONNECTION_PARAMS, { location: "brazilsouth" });
    expect(created.name).toBe(CROSS_CONNECTION_NAME);
    const patched = await client.updateTags(CROSS_CONNECTION_PARAMS, { tags: { tag2: "value2" } });
    expect(patched.tags).toEqual({ tag2: "value2" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "brazilsouth" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("peering CRUD dispatches GET, PUT and DELETE, tolerating 204 No Content", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(PEERING, 201);
      }
      return json(url.pathname.endsWith("/peerings") ? PEERING_LIST : PEERING);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listPeerings(CROSS_CONNECTION_PARAMS);
    expect(list.value).toHaveLength(1);
    const fetched = await client.getPeering(PEERING_PARAMS);
    expect(fetched.properties?.vlanId).toBe(200);
    const upserted = await client.createOrUpdatePeering(PEERING_PARAMS, { properties: { vlanId: 200 } });
    expect(upserted.name).toBe(PEERING_NAME);
    const deleted = await client.deletePeering(PEERING_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${CROSS_CONNECTION_PATH}/peerings`);
    expect(calls[3]?.url.pathname).toBe(PEERING_PATH);
  });

  test("ARP, route table and route table summary posts target the device sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("arpTables")) {
        return json(ARP_TABLE);
      }
      if (url.pathname.includes("routeTablesSummary")) {
        return json(ROUTE_TABLE_SUMMARY);
      }
      return json(ROUTE_TABLE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const arp = await client.listArpTable(DEVICE_PARAMS);
    expect(arp.value?.[0]?.macAddress).toBe("885a.9269.9110");
    const routes = await client.listRoutesTable(DEVICE_PARAMS);
    expect(routes.value?.[0]?.network).toBe("10.6.0.0/16");
    const summary = await client.listRoutesTableSummary(DEVICE_PARAMS);
    expect(summary.value?.[0]?.upDown).toBe("1d14h");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CROSS_CONNECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCrossConnection(CROSS_CONNECTION_PARAMS)).resolves.toEqual(CROSS_CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCrossConnections().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getPeering(PEERING_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listCrossConnections()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/crossConnections")).toThrow("Unsupported protocol");
    expect(() => client.resolveUrl("https://evil.example.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CROSS_CONNECTION));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "abc\r\nX-Injected: 1" },
    });
    await expect(client.getCrossConnection(CROSS_CONNECTION_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listCrossConnections({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getCrossConnection(CROSS_CONNECTION_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("nextPage follows a pageable nextLink on the same origin", async () => {
    const nextLink = `https://management.azure.com/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteCrossConnections?page=2`;
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const page = await client.nextPage<typeof CROSS_CONNECTION_LIST>(nextLink);
    expect(page.value).toHaveLength(1);
    expect(calls[0]?.url.searchParams.get("page")).toBe("2");
    await expect(client.nextPage("https://evil.example.test/next")).rejects.toThrow("SSRF blocked");
  });

  test("waitForOperation polls until a terminal state", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ status: "InProgress" }) : json({ status: "Succeeded", id: "/operations/1" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const final = await client.waitForOperation(
      `https://management.azure.com/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/westus/operations/1`,
      { maxPolls: 5 }
    );
    expect(final.status).toBe("Succeeded");
    expect(calls).toHaveLength(3);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("list tool executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CROSS_CONNECTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CROSS_CONNECTION_LIST));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("express_route_cross_connections_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      crossConnectionName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_cross_connections_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      crossConnectionName: CROSS_CONNECTION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update tags and peering upsert round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => (init?.method === "PUT" ? json(PEERING) : json(CROSS_CONNECTION)));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      crossConnectionName: CROSS_CONNECTION_NAME,
    };
    const created = await server.callTool("express_route_cross_connections_create_or_update", {
      ...base,
      crossConnection: { location: "brazilsouth", tags: { env: "test" } },
    });
    expect(created.isError).toBeUndefined();
    const tagged = await server.callTool("express_route_cross_connections_update_tags", {
      ...base,
      tags: { env: "prod" },
    });
    expect(tagged.isError).toBeUndefined();
    const peering = await server.callTool("express_route_cross_connection_peerings_create_or_update", {
      ...base,
      peeringName: PEERING_NAME,
      peering: { properties: { vlanId: 200, peeringType: "AzurePrivatePeering" } },
    });
    expect(peering.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "PUT"]);
  });

  test("peering delete and device diagnostics dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 202 });
      }
      if (url.pathname.includes("arpTables")) {
        return json(ARP_TABLE);
      }
      if (url.pathname.includes("routeTablesSummary")) {
        return json(ROUTE_TABLE_SUMMARY);
      }
      return json(ROUTE_TABLE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      crossConnectionName: CROSS_CONNECTION_NAME,
      peeringName: PEERING_NAME,
    };
    const deleted = await server.callTool("express_route_cross_connection_peerings_delete", base);
    expect(deleted.content[0]?.text).toBe("null");
    const arp = await server.callTool("express_route_cross_connections_list_arp_table", {
      ...base,
      devicePath: DEVICE_PATH,
    });
    expect(arp.isError).toBeUndefined();
    await server.callTool("express_route_cross_connections_list_routes_table", { ...base, devicePath: DEVICE_PATH });
    await server.callTool("express_route_cross_connections_list_routes_table_summary", {
      ...base,
      devicePath: DEVICE_PATH,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      PEERING_PATH,
      `${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
    ]);
  });

  test("peering list and get tools read the peering endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("/peerings") ? PEERING_LIST : PEERING));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      crossConnectionName: CROSS_CONNECTION_NAME,
    };
    const list = await server.callTool("express_route_cross_connection_peerings_list", base);
    expect(list.isError).toBeUndefined();
    const single = await server.callTool("express_route_cross_connection_peerings_get", {
      ...base,
      peeringName: PEERING_NAME,
    });
    expect(single.isError).toBeUndefined();
    expect(JSON.parse(single.content[0]?.text ?? "{}").properties.vlanId).toBe(200);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${CROSS_CONNECTION_PATH}/peerings`, PEERING_PATH]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
