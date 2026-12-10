import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ScaleUnitNode,
  type ScaleUnitNodeList,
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
    calls.push({
      url: url.toString(),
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

function empty(status = 200): Response {
  return new Response(null, { status });
}

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes";
const NODE_TEMPLATE = `${COLLECTION_TEMPLATE}/{scaleUnitNode}`;
const COLLECTION_PATH =
  "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnitNodes";
const NODE_PATH = `${COLLECTION_PATH}/N1S2`;

const NODE: ScaleUnitNode = {
  id: NODE_PATH,
  location: "local",
  name: "N1S2",
  properties: {
    canPowerOff: false,
    capacity: { cores: 56, memoryGB: 255.875 },
    powerState: "Running",
    scaleUnitName: "S-Cluster",
    scaleUnitNodeStatus: "Running",
    scaleUnitUri: "/fabricLocations/local/scaleUnits/S-Cluster",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/scaleUnitNodes",
};

const NODE_LIST: ScaleUnitNodeList = {
  value: [NODE],
  nextLink: `https://adminmanagement.local.azurestack.external${COLLECTION_PATH}?page=2`,
};

function client(fetch: FetchLike, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    accessToken: "token-value",
    subscriptionId: "sub-1",
    resourceGroupName: "System.local",
    location: "local",
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${NODE_TEMPLATE}`,
      `POST ${NODE_TEMPLATE}/PowerOff`,
      `POST ${NODE_TEMPLATE}/PowerOn`,
      `POST ${NODE_TEMPLATE}/Repair`,
      `POST ${NODE_TEMPLATE}/Shutdown`,
      `POST ${NODE_TEMPLATE}/StartMaintenanceMode`,
      `POST ${NODE_TEMPLATE}/StopMaintenanceMode`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("scaleUnitNodesList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE_LIST));
    const result = await client(fetch).scaleUnitNodesList();
    expect(result).toEqual(NODE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("scaleUnitNodesList forwards the OData filter and per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch).scaleUnitNodesList({ filter: "status eq 'Running'", apiVersion: "2019-08-08" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("status eq 'Running'");
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
  });

  test("scaleUnitNodesGet appends the encoded scaleUnitNode segment", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE));
    const result = await client(fetch).scaleUnitNodesGet({ scaleUnitNode: "N1 S2/x" });
    expect(result).toEqual(NODE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/N1%20S2%2Fx`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("per-call path parameters override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE));
    await client(fetch, { subscriptionId: undefined }).scaleUnitNodesGet({
      subscriptionId: "sub-2",
      resourceGroupName: "Other.rg",
      location: "other",
      scaleUnitNode: "N2S1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-2/resourceGroups/Other.rg/providers/Microsoft.Fabric.Admin/fabricLocations/other/scaleUnitNodes/N2S1"
    );
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(client(fetch, { subscriptionId: undefined }).scaleUnitNodesList()).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    await expect(client(fetch).scaleUnitNodesGet({ scaleUnitNode: "" })).rejects.toThrow(
      "Missing required path parameter: scaleUnitNode"
    );
    expect(calls).toHaveLength(0);
  });

  test("action operations post to their suffix with 202 responses", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const instance = client(fetch);
    const params = { scaleUnitNode: "N1S2" };
    await instance.scaleUnitNodesPowerOff(params);
    await instance.scaleUnitNodesPowerOn(params);
    await instance.scaleUnitNodesShutdown(params);
    await instance.scaleUnitNodesStartMaintenanceMode(params);
    await instance.scaleUnitNodesStopMaintenanceMode(params);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `${NODE_PATH}/PowerOff`,
      `${NODE_PATH}/PowerOn`,
      `${NODE_PATH}/Shutdown`,
      `${NODE_PATH}/StartMaintenanceMode`,
      `${NODE_PATH}/StopMaintenanceMode`,
    ]);
    expect(calls.every((c) => c.method === "POST")).toBe(true);
    expect(calls.every((c) => new URL(c.url).searchParams.get("api-version") === "2016-05-01")).toBe(true);
  });

  test("scaleUnitNodesRepair sends the bare metal node description body", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const body = { clusterName: "S-Cluster", serialNumber: "SN-1", bmcIpv4Address: "10.0.0.9" };
    await client(fetch).scaleUnitNodesRepair({ scaleUnitNode: "N1S2", body });
    const call = calls[0];
    expect(new URL(call?.url ?? "").pathname).toBe(`${NODE_PATH}/Repair`);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NODE_LIST)
    );
    await expect(client(fetch, { baseDelayMs: 1, maxRetries: 2 }).scaleUnitNodesList()).resolves.toEqual(
      NODE_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const error = await client(fetch, { baseDelayMs: 1, maxRetries: 1 })
      .scaleUnitNodesGet({ scaleUnitNode: "N1S2" })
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
    await expect(client(fetch, { maxRetries: 3 }).scaleUnitNodesList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch, { maxRetries: 0 }).scaleUnitNodesList()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(
      client(fetchImpl, { maxRetries: 0 }).scaleUnitNodesList({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const instance = createClient({ baseUrl: "ftp://example.test" });
    expect(() => instance.buildUrl(COLLECTION_TEMPLATE)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await expect(client(fetch, { headers: { "x-bad": "a\r\nb" } }).scaleUnitNodesList()).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${NODE_TEMPLATE}`,
      `POST ${NODE_TEMPLATE}/PowerOff`,
      `POST ${NODE_TEMPLATE}/PowerOn`,
      `POST ${NODE_TEMPLATE}/Shutdown`,
      `POST ${NODE_TEMPLATE}/StartMaintenanceMode`,
      `POST ${NODE_TEMPLATE}/StopMaintenanceMode`,
      `POST ${NODE_TEMPLATE}/Repair`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("scale_unit_nodes_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE_LIST));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "scale_unit_nodes_list");
    if (!tool) {
      throw new Error("scale_unit_nodes_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NODE_LIST));
    expect(calls).toHaveLength(1);
  });

  test("scale_unit_nodes_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(NODE));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("scale_unit_nodes_get", { scaleUnitNode: "N1S2" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NODE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(NODE_PATH);
  });

  test("action and repair handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const server = createMcpServer(client(fetch));
    const powerOff = await server.callTool("scale_unit_nodes_power_off", { scaleUnitNode: "N1S2" });
    expect(powerOff.isError).toBeUndefined();
    expect(powerOff.content[0]?.text).toBe(JSON.stringify({ ok: true }));
    const repair = await server.callTool("scale_unit_nodes_repair", {
      scaleUnitNode: "N1S2",
      body: { clusterName: "S-Cluster" },
    });
    expect(repair.isError).toBeUndefined();
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([`${NODE_PATH}/PowerOff`, `${NODE_PATH}/Repair`]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ clusterName: "S-Cluster" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("scale_unit_nodes_list", { apiVersion: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("scale_unit_nodes_get", {});
    expect(missing.isError).toBe(true);
    const missingBody = await server.callTool("scale_unit_nodes_repair", { scaleUnitNode: "N1S2" });
    expect(missingBody.isError).toBe(true);
    const failure = await server.callTool("scale_unit_nodes_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
