import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkWatcherListResult,
  type PacketCaptureQueryStatusResult,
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

const WATCHERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CAPTURES = `${WATCHERS}/packetCaptures/{packetCaptureName}`;

const EXPECTED_OPERATIONS: string[] = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
  `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`,
  `DELETE ${WATCHERS}`,
  `GET ${WATCHERS}`,
  `PATCH ${WATCHERS}`,
  `PUT ${WATCHERS}`,
  `POST ${WATCHERS}/availableProvidersList`,
  `POST ${WATCHERS}/azureReachabilityReport`,
  `POST ${WATCHERS}/configureFlowLog`,
  `POST ${WATCHERS}/connectivityCheck`,
  `POST ${WATCHERS}/ipFlowVerify`,
  `POST ${WATCHERS}/networkConfigurationDiagnostic`,
  `POST ${WATCHERS}/nextHop`,
  `GET ${WATCHERS}/packetCaptures`,
  `DELETE ${CAPTURES}`,
  `GET ${CAPTURES}`,
  `PUT ${CAPTURES}`,
  `POST ${CAPTURES}/queryStatus`,
  `POST ${CAPTURES}/stop`,
  `POST ${WATCHERS}/queryFlowLogStatus`,
  `POST ${WATCHERS}/queryTroubleshootResult`,
  `POST ${WATCHERS}/securityGroupView`,
  `POST ${WATCHERS}/topology`,
  `POST ${WATCHERS}/troubleshoot`,
];

const WATCHER_LIST: NetworkWatcherListResult = {
  value: [
    {
      name: "nw1",
      location: "eastus",
      type: "Microsoft.Network/networkWatchers",
      properties: { provisioningState: "Succeeded" },
    },
  ],
};

const CAPTURE_STATUS: PacketCaptureQueryStatusResult = {
  name: "pc1",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1",
  captureStartTime: "2016-09-07T12:35:24Z",
  packetCaptureStatus: "Stopped",
  stopReason: "TimeExceeded",
  packetCaptureError: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual(EXPECTED_OPERATIONS);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: "subid" });
    expect(result).toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkWatchers");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersGet interpolates and encodes path parameters", async () => {
    const watcher = { name: "nw1", location: "eastus" };
    const { fetch, calls } = mockFetch(() => json(watcher));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      networkWatcherName: "nw/1",
    });
    expect(result).toEqual(watcher);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkWatchers/nw%2F1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkWatchersCreateOrUpdate issues PUT with a JSON body", async () => {
    const watcher = { name: "nw1", location: "eastus", tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(watcher, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      watcher
    );
    expect(result).toEqual(watcher);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(watcher);
  });

  test("networkWatchersUpdateTags issues PATCH on the watcher path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nw1", tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    await client.networkWatchersUpdateTags(
      { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      { tags: { tag1: "value1" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("networkWatchersDelete resolves on 204 and on polled async operations", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.networkWatchersDelete({ subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    const asyncCalls: string[] = [];
    const asyncFetch: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      asyncCalls.push(`${init?.method ?? "GET"} ${url.pathname}`);
      if ((init?.method ?? "GET") === "DELETE") {
        return new Response(null, {
          status: 202,
          headers: { Location: "https://management.azure.com/operations/op1" },
        });
      }
      return json({ status: "Succeeded" });
    };
    const asyncClient = new OrchidClient({ fetch: asyncFetch });
    await asyncClient.networkWatchersDelete(
      { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      { pollIntervalMs: 1 }
    );
    expect(asyncCalls).toEqual([
      "DELETE /subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1",
      "GET /operations/op1",
    ]);
  });

  test("POST diagnostics send the body and return parsed JSON", async () => {
    const body = { targetResourceId: "/subscriptions/subid/rg1/vm1", sourceIPAddress: "10.0.0.4" };
    const response = { nextHopIpAddress: "10.0.0.1", nextHopType: "VnetLocal" };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersGetNextHop(
      { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" },
      body
    );
    expect(result).toEqual(response);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/nextHop")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("packetCapturesGetStatus and packetCapturesStop target the capture sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CAPTURE_STATUS, 202) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    };
    const status = await client.packetCapturesGetStatus(params);
    expect(status).toEqual(CAPTURE_STATUS);
    await expect(client.packetCapturesStop(params)).resolves.toBeUndefined();
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      "POST /subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1/queryStatus",
      "POST /subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1/packetCaptures/pc1/stop",
    ]);
  });

  test("packetCapturesCreate sends the capture body and packetCapturesList reads the session list", async () => {
    const capture = {
      properties: {
        target: "/subscriptions/subid/resourceGroups/rg2/providers/Microsoft.Compute/virtualMachines/vm1",
        storageLocation: { filePath: "/var/captures/pc1.cap" },
      },
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/packetCaptures") ? json({ value: [{ name: "pc1" }] }) : json({ name: "pc1" }, 201)
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    };
    await client.packetCapturesCreate(params, capture);
    const list = await client.packetCapturesList(params);
    expect(list.value).toEqual([{ name: "pc1" }]);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(capture);
    expect(calls[1]?.method).toBe("GET");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkWatchersListAll({ subscriptionId: "subid" })).resolves.toEqual(WATCHER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "RetryableError", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkWatchersListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "RetryableError", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll({ subscriptionId: "subid" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Network/networkWatchers")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.networkWatchersGet({ subscriptionId: "", resourceGroupName: "rg1", networkWatcherName: "nw1" })
    ).toThrow("Missing required path parameter");
    const crlfClient = new OrchidClient({
      headers: { "X-Test": "value\r\nInjected: 1" },
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
    });
    await expect(crlfClient.networkWatchersListAll({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
  });

  test("propagates the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.networkWatchersListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual([...EXPECTED_OPERATIONS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WATCHER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_list_all");
    if (!tool) {
      throw new Error("network_watchers_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER_LIST));
  });

  test("packet_captures_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("packet_captures_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("packet_captures_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_watchers_get_next_hop forwards the body and returns serialized data", async () => {
    const response = { nextHopIpAddress: "10.0.0.1", nextHopType: "VnetLocal" };
    const { fetch, calls } = mockFetch(() => json(response));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_watchers_get_next_hop", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { targetResourceId: "/subscriptions/subid/rg1/vm1", sourceIPAddress: "10.0.0.4" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(response));
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      targetResourceId: "/subscriptions/subid/rg1/vm1",
      sourceIPAddress: "10.0.0.4",
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_OPERATIONS.length);
  });

  test("packet_captures_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "packet_captures_delete");
    if (!tool) {
      throw new Error("packet_captures_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      packetCaptureName: "pc1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("network_watchers_create_or_update rejects bodies without a declared field", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("network_watchers_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkWatcherName: "nw1",
      body: { location: "eastus", unsupported: true },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
