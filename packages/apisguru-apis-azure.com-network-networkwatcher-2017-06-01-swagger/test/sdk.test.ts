import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkWatcher,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SUB = "sub-id";
const RG = "rg1";
const NW = "nw1";
const PC = "pc1";
const WATCHERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER_TEMPLATE = `${WATCHERS_TEMPLATE}/{networkWatcherName}`;
const CAPTURE_TEMPLATE = `${WATCHER_TEMPLATE}/packetCaptures/{packetCaptureName}`;
const WATCHER_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}`;

const WATCHER: NetworkWatcher = {
  id: WATCHER_PATH,
  location: "eastus",
  name: NW,
  properties: { provisioningState: "Succeeded" },
  tags: {},
  type: "Microsoft.Network/networkWatchers",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers");
    expect(keys).toContain(`PUT ${CAPTURE_TEMPLATE}`);
    expect(keys).toContain(`POST ${WATCHER_TEMPLATE}/ipFlowVerify`);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(20);
    expect(ids).toContain("NetworkWatchers_GetTroubleshooting");
  });
});

describe("OrchidClient", () => {
  test("networkWatchersListAll hits the subscription path with api-version", async () => {
    const payload = { value: [WATCHER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersListAll({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkWatchers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkWatchersList encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.networkWatchersList({ subscriptionId: "sub id", resourceGroupName: "rg one" });
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.Network/networkWatchers"
    );
  });

  test("networkWatchersGet sends the bearer token and returns the watcher", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkWatchersGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(result).toEqual(WATCHER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.url.pathname).toBe(WATCHER_PATH);
  });

  test("networkWatchersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WATCHER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW },
      { location: "eastus" }
    );
    expect(result).toEqual(WATCHER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("networkWatchersDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkWatchersDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("post action methods target the right sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ access: "Allow", ruleName: "Rule1" }));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW };
    await client.networkWatchersVerifyIPFlow(params, {
      targetResourceId: "/vm",
      direction: "Inbound",
      protocol: "TCP",
      localPort: "80",
      remotePort: "443",
      localIPAddress: "10.0.0.1",
      remoteIPAddress: "10.0.0.2",
    });
    await client.networkWatchersGetTopology(params, { targetResourceGroupName: RG });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WATCHER_PATH}/ipFlowVerify`,
      `${WATCHER_PATH}/topology`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("packet capture CRUD uses the capture path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 202 }) : json({ name: PC })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      packetCaptureName: PC,
    };
    await client.packetCapturesGet(params);
    await client.packetCapturesCreate(params, { properties: { target: "/vm", storageLocation: {} } });
    await client.packetCapturesStop(params);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${WATCHER_PATH}/packetCaptures/${PC}`,
      `PUT ${WATCHER_PATH}/packetCaptures/${PC}`,
      `POST ${WATCHER_PATH}/packetCaptures/${PC}/stop`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WATCHER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkWatchersGet({ subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW })
    ).resolves.toEqual(WATCHER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkWatchersListAll({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkWatchersListAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkWatchersListAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/networkWatchers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.networkWatchersList({ subscriptionId: "", resourceGroupName: RG })).toThrow(
      "Missing required path parameter"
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
    await expect(
      client.networkWatchersListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`POST ${WATCHER_TEMPLATE}/troubleshoot`);
    expect(keys).toContain(`POST ${CAPTURE_TEMPLATE}/queryStatus`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_watchers_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WATCHER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_watchers_get");
    if (!tool) {
      throw new Error("network_watchers_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, networkWatcherName: NW });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WATCHER));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("network_watchers_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_watchers_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("packet_captures_stop serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("packet_captures_stop", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      packetCaptureName: PC,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });

  test("topology tool forwards its body and returns serialized data", async () => {
    const topology = { id: "guid", resources: [{ name: "app" }] };
    const { fetch, calls } = mockFetch(() => json(topology));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_watchers_get_topology", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      body: { targetResourceGroupName: RG },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(topology));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ targetResourceGroupName: RG });
  });
});
