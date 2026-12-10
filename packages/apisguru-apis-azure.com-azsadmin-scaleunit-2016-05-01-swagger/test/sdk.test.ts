import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ScaleUnit,
  type ScaleUnitList,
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
    calls.push({
      url: url.toString(),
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

const COLLECTION_PATH =
  "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits";
const ITEM_PATH = `${COLLECTION_PATH}/S-Cluster`;
const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits";

const SCALE_UNIT: ScaleUnit = {
  id: `/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits/S-Cluster`,
  location: "local",
  name: "S-Cluster",
  properties: {
    isMultiNode: false,
    logicalFaultDomain: 0,
    nodes: [
      "/subscriptions/sub-1/resourceGroups/system.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnitNodes/HC1u15a2437",
    ],
    scaleUnitType: "HyperConverged",
    state: "Running",
    totalCapacity: { cores: 32, memoryGB: 511.8877 },
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/scaleUnits",
};

const SCALE_UNIT_LIST: ScaleUnitList = {
  value: [SCALE_UNIT],
  nextLink: `https://adminmanagement.local.azurestack.external${COLLECTION_PATH}?page=2`,
};

const CREATE_BODY = {
  clusterName: "cluster",
  infrastructureNetwork: { subnet: ["10.0.0.0/25"], vlanId: ["7"] },
  netQosPriority: 5,
  physicalNodes: [{ bmcIpAddress: "10.0.0.10", name: "HC1" }],
  softwareBgpAsn: "65000",
  storageNetwork: { subnet: ["10.0.1.0/25"], vlanId: ["8"] },
  torSwitchBgpAsn: "65001",
  torSwitchBgpPeerIp: ["10.0.0.1"],
};

const SCALE_OUT_BODY = {
  awaitStorageConvergence: true,
  nodeList: [{ bmcIpv4Address: "10.0.0.11", computerName: "HC2" }],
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
      `GET ${COLLECTION_TEMPLATE}/{scaleUnit}`,
      `POST ${COLLECTION_TEMPLATE}/{scaleUnit}/createFromJson`,
      `POST ${COLLECTION_TEMPLATE}/{scaleUnit}/scaleOut`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("scaleUnitsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SCALE_UNIT_LIST));
    const result = await client(fetch).scaleUnitsList();
    expect(result).toEqual(SCALE_UNIT_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("scaleUnitsList forwards the OData filter and per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch).scaleUnitsList({ filter: "state eq 'Running'", apiVersion: "2019-08-08" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Running'");
    expect(url.searchParams.get("api-version")).toBe("2019-08-08");
  });

  test("scaleUnitsGet appends the encoded scaleUnit segment", async () => {
    const { fetch, calls } = mockFetch(() => json(SCALE_UNIT));
    const result = await client(fetch).scaleUnitsGet({ scaleUnit: "S Cluster/01" });
    expect(result).toEqual(SCALE_UNIT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/S%20Cluster%2F01`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("scaleUnitsCreateFromJson posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const result = await client(fetch).scaleUnitsCreateFromJson({
      scaleUnit: "S-Cluster",
      body: CREATE_BODY,
    });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ITEM_PATH}/createFromJson`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("scaleUnitsScaleOut posts the JSON body and returns the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Succeeded" }));
    const result = await client(fetch).scaleUnitsScaleOut({
      scaleUnit: "S-Cluster",
      body: SCALE_OUT_BODY,
    });
    expect(result).toEqual({ status: "Succeeded" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ITEM_PATH}/scaleOut`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SCALE_OUT_BODY);
  });

  test("per-call path parameters override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(SCALE_UNIT));
    await client(fetch, { subscriptionId: undefined }).scaleUnitsGet({
      subscriptionId: "sub-2",
      resourceGroupName: "Other.rg",
      location: "other",
      scaleUnit: "S-02",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-2/resourceGroups/Other.rg/providers/Microsoft.Fabric.Admin/fabricLocations/other/scaleUnits/S-02"
    );
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(client(fetch, { subscriptionId: undefined }).scaleUnitsList()).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    await expect(client(fetch).scaleUnitsGet({ scaleUnit: "" })).rejects.toThrow(
      "Missing required path parameter: scaleUnit"
    );
    expect(calls).toHaveLength(0);
  });

  test("supports a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await client(fetch, {
      baseUrl: "https://example.test/",
      accessToken: undefined,
      headers: { "x-ms-client-request-id": "abc" },
    }).scaleUnitsList();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SCALE_UNIT_LIST)
    );
    await expect(
      client(fetch, { baseDelayMs: 1, maxRetries: 2 }).scaleUnitsList()
    ).resolves.toEqual(SCALE_UNIT_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const error = await client(fetch, { baseDelayMs: 1, maxRetries: 1 })
      .scaleUnitsGet({ scaleUnit: "S-Cluster" })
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
    await expect(client(fetch, { maxRetries: 3 }).scaleUnitsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch, { maxRetries: 0 }).scaleUnitsList()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(
      client(fetchImpl, { maxRetries: 0 }).scaleUnitsList({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const instance = createClient({ baseUrl: "ftp://example.test" });
    expect(() => instance.buildUrl(COLLECTION_TEMPLATE)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await expect(
      client(fetch, { headers: { "x-bad": "a\r\nb" } }).scaleUnitsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `GET ${COLLECTION_TEMPLATE}/{scaleUnit}`,
      `POST ${COLLECTION_TEMPLATE}/{scaleUnit}/createFromJson`,
      `POST ${COLLECTION_TEMPLATE}/{scaleUnit}/scaleOut`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("scale_units_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SCALE_UNIT_LIST));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "scale_units_list");
    if (!tool) {
      throw new Error("scale_units_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SCALE_UNIT_LIST));
    expect(calls).toHaveLength(1);
  });

  test("scale_units_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SCALE_UNIT));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("scale_units_get", { scaleUnit: "S-Cluster" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SCALE_UNIT));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
  });

  test("scale_units_create_from_json and scale_units_scale_out handlers post bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(client(fetch));
    const created = await server.callTool("scale_units_create_from_json", {
      scaleUnit: "S-Cluster",
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe("accepted");
    const scaled = await server.callTool("scale_units_scale_out", {
      scaleUnit: "S-Cluster",
      body: SCALE_OUT_BODY,
    });
    expect(scaled.isError).toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ITEM_PATH}/createFromJson`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ITEM_PATH}/scaleOut`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(SCALE_OUT_BODY);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("scale_units_list", { apiVersion: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("scale_units_get", {});
    expect(missing.isError).toBe(true);
    const badBody = await server.callTool("scale_units_scale_out", { scaleUnit: "S-Cluster" });
    expect(badBody.isError).toBe(true);
    const failure = await server.callTool("scale_units_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
