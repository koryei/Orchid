import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  operationFor,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CM,
  CONNECTION_MONITOR,
  CONNECTION_MONITOR_BODY,
  CONNECTION_MONITOR_LIST,
  CONNECTION_MONITOR_PARAMS,
  CONNECTION_MONITOR_QUERY,
  CONNECTION_MONITOR_RESOURCE,
  CONNECTIVITY,
  FLOW_LOG,
  IP_FLOW,
  NEXT_HOP,
  NW,
  PACKET_CAPTURE,
  PACKET_CAPTURE_BODY,
  PACKET_CAPTURE_LIST,
  PACKET_CAPTURE_PARAMS,
  PACKET_CAPTURE_RESOURCE,
  PACKET_CAPTURE_STATUS,
  PC,
  PROVIDERS,
  REACHABILITY,
  RG,
  SECURITY_GROUP_VIEW,
  SERVICE,
  SUB_ID,
  TEMPLATES,
  TOPOLOGY,
  TROUBLESHOOT,
  WATCHER,
  WATCHER_BODY,
  WATCHER_LIST,
  WATCHER_RESOURCE,
  WATCHERS,
} from "./fixtures";

const VM_ID = "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Compute/virtualMachines/vm1";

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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.filter((key) => key === `GET ${TEMPLATES.watcher}`)).toHaveLength(1);
    expect(keys).toContain(`PATCH ${TEMPLATES.watcher}`);
    expect(keys).toContain(`PUT ${TEMPLATES.packetCapture}`);
    expect(keys).toContain(`GET ${TEMPLATES.listAll}`);
  });

  test("derives method names and path placeholders from the route table", () => {
    expect(operationFor("networkWatchersListAll")?.operationId).toBe("NetworkWatchers_ListAll");
    expect(operationFor("packetCapturesGetStatus")?.path).toBe(`${TEMPLATES.packetCapture}/queryStatus`);
    expect(operationFor("missingOperation")).toBeUndefined();
    expect(pathParamNames(TEMPLATES.connectionMonitor)).toEqual([
      "subscriptionId",
      "resourceGroupName",
      "networkWatcherName",
      "connectionMonitorName",
    ]);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll and networkWatchersList target the subscription and group routes", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    expect(await client.networkWatchersListAll({ subscriptionId: SUB_ID })).toEqual(WATCHER_LIST);
    expect(await client.networkWatchersList({ subscriptionId: SUB_ID, resourceGroupName: RG })).toEqual(WATCHER_LIST);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/networkWatchers`,
      WATCHERS,
    ]);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet interpolates path parameters and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_RESOURCE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    expect(await client.networkWatchersGet(SERVICE, { apiVersion: "2019-06-01" })).toEqual(WATCHER_RESOURCE);
    expect(calls[0]?.url.pathname).toBe(WATCHER);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
  });

  test("networkWatchersCreateOrUpdate sends a JSON PUT and networkWatchersUpdateTags sends a PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? json({ ...WATCHER_RESOURCE, tags: { tag1: "value1" } }) : json(WATCHER_RESOURCE)
    );
    const client = createClient({ fetch });
    expect(await client.networkWatchersCreateOrUpdate({ ...SERVICE, body: WATCHER_BODY })).toEqual(WATCHER_RESOURCE);
    const patched = await client.networkWatchersUpdateTags({ ...SERVICE, body: { tags: { tag1: "value1" } } });
    expect(patched).toEqual({ ...WATCHER_RESOURCE, tags: { tag1: "value1" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(WATCHER_BODY);
  });

  test("networkWatchersDelete resolves void on 202 Accepted", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    await expect(createClient({ fetch }).networkWatchersDelete(SERVICE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("connection monitor operations cover list, get, create, query, start, stop and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || url.pathname.endsWith("/start") || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/query")) {
        return json(CONNECTION_MONITOR_QUERY);
      }
      if (url.pathname.endsWith("/connectionMonitors")) {
        return json(CONNECTION_MONITOR_LIST);
      }
      return json(CONNECTION_MONITOR_RESOURCE);
    });
    const client = createClient({ fetch });
    expect(await client.connectionMonitorsList(SERVICE)).toEqual(CONNECTION_MONITOR_LIST);
    expect(await client.connectionMonitorsGet(CONNECTION_MONITOR_PARAMS)).toEqual(CONNECTION_MONITOR_RESOURCE);
    expect(
      await client.connectionMonitorsCreateOrUpdate({ ...CONNECTION_MONITOR_PARAMS, body: CONNECTION_MONITOR_BODY })
    ).toEqual(CONNECTION_MONITOR_RESOURCE);
    expect(await client.connectionMonitorsQuery(CONNECTION_MONITOR_PARAMS)).toEqual(CONNECTION_MONITOR_QUERY);
    await client.connectionMonitorsStart(CONNECTION_MONITOR_PARAMS);
    await client.connectionMonitorsStop(CONNECTION_MONITOR_PARAMS);
    await client.connectionMonitorsDelete(CONNECTION_MONITOR_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "POST", "DELETE"]);
    expect(calls[3]?.url.pathname).toBe(`${CONNECTION_MONITOR}/query`);
    expect(calls[4]?.url.pathname).toBe(`${CONNECTION_MONITOR}/start`);
    expect(calls[5]?.url.pathname).toBe(`${CONNECTION_MONITOR}/stop`);
  });

  test("packet capture operations cover list, get, create, status, stop and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 202 });
      }
      if (url.pathname.endsWith("/queryStatus")) {
        return json(PACKET_CAPTURE_STATUS);
      }
      if (url.pathname.endsWith("/packetCaptures")) {
        return json(PACKET_CAPTURE_LIST);
      }
      return json(PACKET_CAPTURE_RESOURCE, init?.method === "PUT" ? 201 : 200);
    });
    const client = createClient({ fetch });
    expect(await client.packetCapturesList(SERVICE)).toEqual(PACKET_CAPTURE_LIST);
    expect(await client.packetCapturesGet(PACKET_CAPTURE_PARAMS)).toEqual(PACKET_CAPTURE_RESOURCE);
    expect(await client.packetCapturesCreate({ ...PACKET_CAPTURE_PARAMS, body: PACKET_CAPTURE_BODY })).toEqual(
      PACKET_CAPTURE_RESOURCE
    );
    expect(await client.packetCapturesGetStatus(PACKET_CAPTURE_PARAMS)).toEqual(PACKET_CAPTURE_STATUS);
    await client.packetCapturesStop(PACKET_CAPTURE_PARAMS);
    await client.packetCapturesDelete(PACKET_CAPTURE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "DELETE"]);
    expect(calls[3]?.url.pathname).toBe(`${PACKET_CAPTURE}/queryStatus`);
    expect(calls[2]?.url.pathname).toBe(PACKET_CAPTURE);
  });

  test("analysis POST operations return their documented payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/availableProvidersList")) return json(PROVIDERS);
      if (url.pathname.endsWith("/azureReachabilityReport")) return json(REACHABILITY);
      if (url.pathname.endsWith("/connectivityCheck")) return json(CONNECTIVITY);
      if (url.pathname.endsWith("/ipFlowVerify")) return json(IP_FLOW);
      if (url.pathname.endsWith("/nextHop")) return json(NEXT_HOP);
      if (url.pathname.endsWith("/configureFlowLog") || url.pathname.endsWith("/queryFlowLogStatus")) {
        return json(FLOW_LOG);
      }
      if (url.pathname.endsWith("/securityGroupView")) return json(SECURITY_GROUP_VIEW);
      if (url.pathname.endsWith("/topology")) return json(TOPOLOGY);
      return json(TROUBLESHOOT);
    });
    const client = createClient({ fetch });
    expect(
      await client.networkWatchersListAvailableProviders({ ...SERVICE, body: { country: "United States" } })
    ).toEqual(PROVIDERS);
    expect(
      await client.networkWatchersGetAzureReachabilityReport({
        ...SERVICE,
        body: {
          providerLocation: { country: "United States" },
          startTime: "2017-09-01T00:00:00Z",
          endTime: "2017-09-10T00:00:00Z",
        },
      })
    ).toEqual(REACHABILITY);
    expect(
      await client.networkWatchersCheckConnectivity({
        ...SERVICE,
        body: { source: { resourceId: VM_ID }, destination: { address: "bing.com", port: 80 } },
      })
    ).toEqual(CONNECTIVITY);
    expect(
      await client.networkWatchersVerifyIPFlow({
        ...SERVICE,
        body: {
          targetResourceId: VM_ID,
          direction: "Outbound",
          protocol: "TCP",
          localPort: "80",
          remotePort: "443",
          localIPAddress: "10.0.0.4",
          remoteIPAddress: "10.0.0.5",
        },
      })
    ).toEqual(IP_FLOW);
    expect(
      await client.networkWatchersGetNextHop({
        ...SERVICE,
        body: { targetResourceId: VM_ID, sourceIPAddress: "10.0.0.4", destinationIPAddress: "10.0.0.5" },
      })
    ).toEqual(NEXT_HOP);
    expect(
      await client.networkWatchersSetFlowLogConfiguration({
        ...SERVICE,
        body: { targetResourceId: FLOW_LOG.targetResourceId, properties: FLOW_LOG.properties },
      })
    ).toEqual(FLOW_LOG);
    expect(
      await client.networkWatchersGetFlowLogStatus({ ...SERVICE, body: { targetResourceId: FLOW_LOG.targetResourceId } })
    ).toEqual(FLOW_LOG);
    expect(await client.networkWatchersGetVMSecurityRules({ ...SERVICE, body: { targetResourceId: VM_ID } })).toEqual(
      SECURITY_GROUP_VIEW
    );
    expect(await client.networkWatchersGetTopology({ ...SERVICE, body: { targetResourceGroupName: RG } })).toEqual(
      TOPOLOGY
    );
    expect(
      await client.networkWatchersGetTroubleshooting({
        ...SERVICE,
        body: { targetResourceId: VM_ID, properties: { storageId: "st1", storagePath: "path" } },
      })
    ).toEqual(TROUBLESHOOT);
    expect(
      await client.networkWatchersGetTroubleshootingResult({ ...SERVICE, body: { targetResourceId: VM_ID } })
    ).toEqual(TROUBLESHOOT);
    expect(calls).toHaveLength(11);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls.every((call) => call.headers.get("Content-Type") === "application/json")).toBe(true);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.networkWatchersListAll({ subscriptionId: SUB_ID });
    await client.networkWatchersListAll({ subscriptionId: SUB_ID });
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(WATCHER_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersGet(SERVICE)).resolves.toEqual(WATCHER_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkWatchersList({ subscriptionId: SUB_ID, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersGet(SERVICE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new OrchidClient({ fetch, maxRetries: 0 }).networkWatchersListAll({ subscriptionId: SUB_ID })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, empty segments, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, networkWatcherName: NW };
    expect(() => client.buildUrl(TEMPLATES.watcher, { ...base, subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(TEMPLATES.watcher, { ...base, subscriptionId: "" })).toThrow("Empty path parameter");
    expect(() => client.buildUrl(TEMPLATES.watcher, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.listAll)).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl(TEMPLATES.watcher, { ...base, networkWatcherName: "n w1" })).not.toThrow();
    expect(client.buildUrl(TEMPLATES.watcher, base).origin).toBe("https://management.azure.com");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.networkWatchersListAll({ subscriptionId: SUB_ID })).rejects.toThrow("Invalid CRLF sequence");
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
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WATCHER_RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const result = await tool.handler(SERVICE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER_RESOURCE));
  });

  test("connection_monitors_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("connection_monitors_get", {
      ...CONNECTION_MONITOR_PARAMS,
      connectionMonitorName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("connection_monitors_get", CONNECTION_MONITOR_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("packet capture tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 202 });
      }
      if (url.pathname.endsWith("/queryStatus")) {
        return json(PACKET_CAPTURE_STATUS);
      }
      if (url.pathname.endsWith("/packetCaptures")) {
        return json(PACKET_CAPTURE_LIST);
      }
      return json(PACKET_CAPTURE_RESOURCE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("packet_captures_list", SERVICE)).isError).toBeUndefined();
    expect((await server.callTool("packet_captures_get", PACKET_CAPTURE_PARAMS)).isError).toBeUndefined();
    expect(
      (await server.callTool("packet_captures_create", { ...PACKET_CAPTURE_PARAMS, body: PACKET_CAPTURE_BODY })).isError
    ).toBeUndefined();
    const status = await server.callTool("packet_captures_get_status", PACKET_CAPTURE_PARAMS);
    expect(JSON.parse(status.content[0]?.text ?? "{}").packetCaptureStatus).toBe("Stopped");
    expect((await server.callTool("packet_captures_stop", PACKET_CAPTURE_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("packet_captures_delete", PACKET_CAPTURE_PARAMS)).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "DELETE"]);
  });

  test("analysis tools forward their bodies to the matching paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/ipFlowVerify")) return json(IP_FLOW);
      if (url.pathname.endsWith("/topology")) return json(TOPOLOGY);
      return json(CONNECTIVITY);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const check = await server.callTool("network_watchers_check_connectivity", {
      ...SERVICE,
      body: { source: { resourceId: VM_ID }, destination: { address: "bing.com", port: 80 } },
    });
    expect(check.isError).toBeUndefined();
    const flow = await server.callTool("network_watchers_verify_ip_flow", {
      ...SERVICE,
      body: {
        targetResourceId: VM_ID,
        direction: "Outbound",
        protocol: "TCP",
        localPort: "80",
        remotePort: "443",
        localIPAddress: "10.0.0.4",
        remoteIPAddress: "10.0.0.5",
      },
    });
    expect(JSON.parse(flow.content[0]?.text ?? "{}").access).toBe("Allow");
    const topology = await server.callTool("network_watchers_get_topology", {
      ...SERVICE,
      body: { targetResourceGroupName: RG },
    });
    expect(topology.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WATCHER}/connectivityCheck`,
      `${WATCHER}/ipFlowVerify`,
      `${WATCHER}/topology`,
    ]);
    const badIp = await server.callTool("network_watchers_verify_ip_flow", {
      ...SERVICE,
      body: {
        targetResourceId: VM_ID,
        direction: "Outbound",
        protocol: "TCP",
        localPort: "80",
        remotePort: "443",
        localIPAddress: "not-an-ip",
        remoteIPAddress: "10.0.0.5",
      },
    });
    expect(badIp.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("networkwatcher");
  });

  test("connection monitor tools reach their routes with the right verbs", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE" || url.pathname.endsWith("/start") || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/query")) {
        return json(CONNECTION_MONITOR_QUERY);
      }
      if (url.pathname.endsWith("/connectionMonitors")) {
        return json(CONNECTION_MONITOR_LIST);
      }
      return json(CONNECTION_MONITOR_RESOURCE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("connection_monitors_list", SERVICE)).isError).toBeUndefined();
    expect((await server.callTool("connection_monitors_query", CONNECTION_MONITOR_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("connection_monitors_start", CONNECTION_MONITOR_PARAMS)).content[0]?.text).toBe(
      JSON.stringify({ started: true })
    );
    expect((await server.callTool("connection_monitors_stop", CONNECTION_MONITOR_PARAMS)).content[0]?.text).toBe(
      JSON.stringify({ stopped: true })
    );
    expect(
      (
        await server.callTool("connection_monitors_create_or_update", {
          ...CONNECTION_MONITOR_PARAMS,
          body: CONNECTION_MONITOR_BODY,
        })
      ).isError
    ).toBeUndefined();
    expect((await server.callTool("connection_monitors_delete", CONNECTION_MONITOR_PARAMS)).content[0]?.text).toBe(
      JSON.stringify({ deleted: true })
    );
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WATCHER}/connectionMonitors`,
      `${WATCHER}/connectionMonitors/${CM}/query`,
      `${WATCHER}/connectionMonitors/${CM}/start`,
      `${WATCHER}/connectionMonitors/${CM}/stop`,
      `${WATCHER}/connectionMonitors/${CM}`,
      `${WATCHER}/connectionMonitors/${CM}`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST", "POST", "PUT", "DELETE"]);
  });
});

describe("fixtures sanity", () => {
  test("watcher identifiers match the Azure resource layout", () => {
    expect(WATCHER).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}`
    );
    expect(PACKET_CAPTURE).toBe(`${WATCHER}/packetCaptures/${PC}`);
    expect(WATCHER_RESOURCE.name).toBe(NW);
  });
});
