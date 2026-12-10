import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Drive,
  type DriveList,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const DRIVES_PATH =
  "/subscriptions/sub-1/resourceGroups/System.redmond/providers/Microsoft.Fabric.Admin/fabricLocations/redmond/scaleUnits/s-cluster/storageSubSystems/stbs/drives";

const DRIVE: Drive = {
  id: `${DRIVES_PATH}/drive-1`,
  location: "redmond",
  name: "drive-1",
  properties: {
    action: "",
    capacityGB: 1024,
    description: "",
    firmwareVersion: "1.0",
    healthStatus: "Healthy",
    isIndicationEnabled: false,
    manufacturer: "Msft",
    mediaType: "HDD",
    model: "Virtual Disk",
    operationalStatus: "OK",
    physicalLocation: "Integrated : Adapter 1 : Port 0 : Target 0 : LUN 4",
    serialNumber: "4GV095AX",
    storageNode: "redmond/v-Host4",
    storagePool: "SU1_Pool",
    usage: "Capacity",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/scaleUnits/storageSubSystems/drives",
};

const DRIVE_LIST: DriveList = { value: [DRIVE] };

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.redmond",
  location: "redmond",
  scaleUnit: "s-cluster",
  storageSubSystem: "stbs",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/drives",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/drives/{drive}",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual(["Drives_List", "Drives_Get"]);
  });
});

describe("OrchidClient", () => {
  test("drivesList hits the drives collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.drivesList(SCOPE);
    expect(result).toEqual(DRIVE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(DRIVES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("drivesGet resolves a single drive and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE));
    const client = createClient({ fetch });
    const result = await client.drivesGet({ ...SCOPE, subscriptionId: "sub 1", drive: "drive/1" });
    expect(result).toEqual(DRIVE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(DRIVES_PATH.replace("/subscriptions/sub-1", "/subscriptions/sub%201") + "/drive%2F1");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });

  test("forwards the $filter query parameter and custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE_LIST));
    const client = createClient({ fetch });
    await client.drivesList({ ...SCOPE, apiVersion: "2019-05-01", filter: "healthStatus eq 'Healthy'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.drivesList(SCOPE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DRIVE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.drivesList(SCOPE)).resolves.toEqual(DRIVE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.drivesGet({ ...SCOPE, drive: "drive-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "drive not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.drivesGet({ ...SCOPE, drive: "missing" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "drive not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.drivesList(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/drives")).toThrow("Unsupported protocol");
    expect(() => client.drivesList({ ...SCOPE, subscriptionId: "" })).toThrow(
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
    await expect(client.drivesList(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/drives",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/drives/{drive}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("drives_list handler executes the SDK call with $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "drives_list");
    if (!tool) {
      throw new Error("drives_list tool missing");
    }
    const result = await tool.handler({ ...SCOPE, filter: "healthStatus eq 'Healthy'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DRIVE_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("drives_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "drives_get");
    if (!tool) {
      throw new Error("drives_get tool missing");
    }
    const result = await tool.handler({ ...SCOPE, drive: "drive-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DRIVE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DRIVES_PATH}/drive-1`);
  });

  test("tools validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("drives_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("drives_get", { ...SCOPE, drive: "drive-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DRIVE_LIST)).fetch }));
    const ok = await server.callTool("drives_list", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DRIVE_LIST));
    expect(server.listTools()).toHaveLength(2);
    expect(server.listTools().map((tool) => tool.name)).toEqual(["drives_list", "drives_get"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
