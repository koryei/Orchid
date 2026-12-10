import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  PAGINATED_OPERATION_IDS,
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

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

/** The `X-Amz-Target` segment of an OpenAPI path is a URL fragment, so compare path + hash. */
function targetOf(rawUrl: string): string {
  const url = new URL(rawUrl);
  return `${url.pathname}${url.hash}`;
}

const VEHICLE = "vehicle-1";
const FLEET = "fleet-1";
const ARN = "arn:aws:iotfleetwise:us-east-1:123456789012:campaign/campaign-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique target path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(50);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(50);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/#X-Amz-Target=IoTAutobahnControlPlane."))).toBe(
      true
    );
    expect(SDK_ENDPOINTS.find((entry) => entry.operationId === "CreateCampaign")?.path).toBe(
      "/#X-Amz-Target=IoTAutobahnControlPlane.CreateCampaign"
    );
  });

  test("paginated operation list matches the spec query parameters", () => {
    expect(PAGINATED_OPERATION_IDS).toHaveLength(13);
    expect(PAGINATED_OPERATION_IDS).toContain("GetVehicleStatus");
    expect(PAGINATED_OPERATION_IDS).toContain("ListVehiclesInFleet");
    expect(PAGINATED_OPERATION_IDS).not.toContain("CreateVehicle");
  });
});

describe("OrchidClient", () => {
  test("createVehicle posts the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ vehicleName: VEHICLE, arn: ARN }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.createVehicle({
      body: { vehicleName: VEHICLE, modelManifestArn: ARN, decoderManifestArn: ARN },
    });
    expect(result.vehicleName).toBe(VEHICLE);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(targetOf(call?.url ?? "")).toBe("/#X-Amz-Target=IoTAutobahnControlPlane.CreateVehicle");
    expect(call?.headers.get("X-Amz-Target")).toBe("IoTAutobahnControlPlane.CreateVehicle");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const sent = JSON.parse(call?.body ?? "{}") as { vehicleName: string };
    expect(sent.vehicleName).toBe(VEHICLE);
  });

  test("paginated operations forward maxResults and nextToken as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ vehicles: [VEHICLE], nextToken: "token-2" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listVehicles({ maxResults: "10", nextToken: "token-1" });
    expect(result.nextToken).toBe("token-2");
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.pathname}${url.hash}`).toBe("/#X-Amz-Target=IoTAutobahnControlPlane.ListVehicles");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("token-1");
  });

  test("non-paginated operations drop pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getFleet({ body: { fleetId: FLEET }, maxResults: "5", nextToken: "ignored" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ fleetId: FLEET });
  });

  test("every operation method resolves to its own OpenAPI path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const methods = [
      client.associateVehicleFleet,
      client.batchCreateVehicle,
      client.batchUpdateVehicle,
      client.createCampaign,
      client.createDecoderManifest,
      client.createFleet,
      client.createModelManifest,
      client.createSignalCatalog,
      client.createVehicle,
      client.deleteCampaign,
      client.deleteDecoderManifest,
      client.deleteFleet,
      client.deleteModelManifest,
      client.deleteSignalCatalog,
      client.deleteVehicle,
      client.disassociateVehicleFleet,
      client.getCampaign,
      client.getDecoderManifest,
      client.getFleet,
      client.getLoggingOptions,
      client.getModelManifest,
      client.getRegisterAccountStatus,
      client.getSignalCatalog,
      client.getVehicle,
      client.getVehicleStatus,
      client.importDecoderManifest,
      client.importSignalCatalog,
      client.listCampaigns,
      client.listDecoderManifestNetworkInterfaces,
      client.listDecoderManifestSignals,
      client.listDecoderManifests,
      client.listFleets,
      client.listFleetsForVehicle,
      client.listModelManifestNodes,
      client.listModelManifests,
      client.listSignalCatalogNodes,
      client.listSignalCatalogs,
      client.listTagsForResource,
      client.listVehicles,
      client.listVehiclesInFleet,
      client.putLoggingOptions,
      client.registerAccount,
      client.tagResource,
      client.untagResource,
      client.updateCampaign,
      client.updateDecoderManifest,
      client.updateFleet,
      client.updateModelManifest,
      client.updateSignalCatalog,
      client.updateVehicle,
    ];
    for (const method of methods) {
      await method.call(client);
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    const targets = calls.map((call) => targetOf(call.url)).sort();
    expect(targets).toEqual(SDK_ENDPOINTS.map((entry) => entry.path).sort());
  });

  test("call rejects an unknown operationId", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    await expect(client.call("NoSuchOperation")).rejects.toThrow("Unknown operationId");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ fleets: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFleets()).resolves.toEqual({ fleets: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCampaigns().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteVehicle({ body: { vehicleName: VEHICLE } })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getVehicle({ body: { vehicleName: VEHICLE } })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Amz-Security-Token": "a\r\nb" } });
    await expect(client.listTagsForResource({ body: { ResourceARN: ARN } })).rejects.toThrow("Invalid CRLF");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/#X-Amz-Target=IoTAutobahnControlPlane.GetFleet")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://example.test" });
    expect(httpsClient.buildUrl("/#X-Amz-Target=IoTAutobahnControlPlane.GetFleet").origin).toBe(
      "https://example.test"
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
    await expect(client.listVehicles({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_vehicles handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ vehicleSummaries: [{ vehicleName: VEHICLE }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_vehicles");
    if (!tool) {
      throw new Error("list_vehicles tool missing");
    }
    const result = await tool.handler({ maxResults: "10" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"vehicleSummaries":[{"vehicleName":"${VEHICLE}"}]}`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("10");
  });

  test("tool handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_vehicle", { body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_vehicle", { body: { vehicleName: VEHICLE } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("tag_resource tool posts tags and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tag_resource", {
      body: { ResourceARN: ARN, Tags: [{ Key: "env", Value: "test" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ResourceARN: ARN,
      Tags: [{ Key: "env", Value: "test" }],
    });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("IoTAutobahnControlPlane.TagResource");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("paginated tools forward query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_fleets_for_vehicle", {
      body: { vehicleName: VEHICLE },
      maxResults: "5",
      nextToken: "n1",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("n1");
  });

  test("non-paginated tools reject pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("get_fleet", { body: { fleetId: FLEET }, maxResults: "5" });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("get_fleet", { body: { fleetId: FLEET } });
    expect(accepted.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("create_campaign tool enforces its required payload fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "campaign-1", arn: ARN }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const incomplete = await server.callTool("create_campaign", { body: { name: "campaign-1" } });
    expect(incomplete.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("create_campaign", {
      body: {
        name: "campaign-1",
        signalCatalogArn: ARN,
        targetArn: ARN,
        collectionScheme: { timeBasedCollectionScheme: { periodMs: 10000 } },
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });
});
