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

const DRIVES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/drives";

const DRIVES_PATH =
  "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits/S-Cluster/storageSubSystems/S-Cluster.azurestack.local/drives";

const DRIVE: Drive = {
  id: `${DRIVES_PATH}/fafadf46-ce35-8e64-aa57-8b0be39d7c64`,
  location: "local",
  name: "fafadf46-ce35-8e64-aa57-8b0be39d7c64",
  properties: {
    action: "",
    canPool: false,
    cannotPoolReason: "In a Pool",
    capacityGB: 1490,
    description: "",
    healthStatus: "Healthy",
    mediaType: "SSD",
    model: "MZ7KM1T6HAJM00D3",
    operationalStatus: "OK",
    physicalLocation: "Slot 0",
    serialNumber: "S2CXNAAH200330",
    storageNode: "local/HC1n22r0409",
    usage: "Journal",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/scaleUnits/storageSubSystems/drives",
};

const DRIVE_LIST: DriveList = { value: [DRIVE] };

const PATH_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  location: "local",
  scaleUnit: "S-Cluster",
  storageSubSystem: "S-Cluster.azurestack.local",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${DRIVES_TEMPLATE}`, `GET ${DRIVES_TEMPLATE}/{drive}`]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "Drives_List",
      "Drives_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("drivesList hits the drives path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.drivesList(PATH_PARAMS);
    expect(result).toEqual(DRIVE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(DRIVES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("drivesGet appends the drive segment and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE));
    const client = createClient({ fetch });
    const result = await client.drivesGet({
      subscriptionId: "sub 1",
      resourceGroupName: "System.local",
      location: "local",
      scaleUnit: "S-Cluster",
      storageSubSystem: "S-Cluster.azurestack.local",
      drive: "drive/1",
      apiVersion: "2018-10-01",
    });
    expect(result).toEqual(DRIVE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits/S-Cluster/storageSubSystems/S-Cluster.azurestack.local/drives/drive%2F1"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("forwards the $filter query parameter on drivesList", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE_LIST));
    const client = new OrchidClient({ fetch });
    await client.drivesList({ ...PATH_PARAMS, filter: "healthStatus eq 'Healthy'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.drivesList(PATH_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DRIVE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.drivesList(PATH_PARAMS)).resolves.toEqual(DRIVE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.drivesList(PATH_PARAMS).catch((err: unknown) => err);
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
    const error = await client.drivesGet({ ...PATH_PARAMS, drive: "missing" }).catch((err: unknown) => err);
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
    await expect(client.drivesList(PATH_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/x/drives")).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().drivesList({ ...PATH_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json(DRIVE_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    const error = await client.drivesList(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.drivesList(PATH_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${DRIVES_TEMPLATE}`, `GET ${DRIVES_TEMPLATE}/{drive}`]);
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
    const result = await tool.handler({ ...PATH_PARAMS, filter: "healthStatus eq 'Healthy'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DRIVE_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("drives_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DRIVE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("drives_get", { ...PATH_PARAMS, drive: "drive-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DRIVE));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/drives/drive-1")).toBe(true);
  });

  test("drives_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("drives_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("drives_list", PATH_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DRIVE_LIST)).fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.listTools().map((tool) => tool.name)).toEqual(["drives_list", "drives_get"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
