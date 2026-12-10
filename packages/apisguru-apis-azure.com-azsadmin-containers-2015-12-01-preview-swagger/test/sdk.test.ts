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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "9ad61516-995c-4873-a21f-7e44904f0ed2";
const FARM = "3cf03497-c44a-4e51-a56f-3987d88c70af";
const SHARE = "||SU1FileServer.azurestack.local|SU1_ObjStore";
const OP = "3ada6328-89ae-4263-8bfd-b76504a2bf66";
const FARMS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}";
const FARMS = `/subscriptions/${SUB}/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/${FARM}`;
const OPERATION_PATH = `${FARMS}/shares/operationresults/${OP}`;
const CONTAINERS_PATH = `${FARMS}/shares/${encodeURIComponent(SHARE)}/containers`;
const DESTINATIONS_PATH = `${FARMS}/shares/${encodeURIComponent(SHARE)}/destinationshares`;
const MIGRATE_PATH = `${FARMS}/shares/${encodeURIComponent(SHARE)}/migrate`;

const EXPECTED_ENDPOINTS = [
  `GET ${FARMS_TEMPLATE}/shares/operationresults/{operationId}`,
  `POST ${FARMS_TEMPLATE}/shares/operationresults/{operationId}`,
  `GET ${FARMS_TEMPLATE}/shares/{shareName}/containers`,
  `GET ${FARMS_TEMPLATE}/shares/{shareName}/destinationshares`,
  `POST ${FARMS_TEMPLATE}/shares/{shareName}/migrate`,
];

const MIGRATION_RESULT = {
  containerName: "ContainerName1",
  destinationShareName: "\\\\192.168.1.1\\DestinationShare",
  failureReason: "",
  jobId: OP,
  migrationStatus: "Active",
  sourceShareName: SHARE,
  storageAccountName: "StorageAccountName1",
  subEntitiesCompleted: 165,
  subEntitiesFailed: 5,
};

const CONTAINER_LIST = [
  {
    accountid: "3fe86317cc0d40e0a0d4833641a64fdb",
    accountname: "srphealthaccount",
    containerState: "Active",
    containerid: 22,
    containername: "azurestackhealthrestrequestprocessed",
    sharename: "\\\\SU1FileServer.azurestack.local\\SU1_ObjStore",
    usedBytesInPrimaryVolume: 2551603200,
  },
];

function newClient(fetch: FetchLike, extra: { maxRetries?: number; baseDelayMs?: number } = {}) {
  return new OrchidClient({
    fetch,
    subscriptionId: SUB,
    farmId: FARM,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("containersMigrationStatus hits the operation results path", async () => {
    const { fetch, calls } = mockFetch(() => json(MIGRATION_RESULT));
    const client = newClient(fetch);
    const result = await client.containersMigrationStatus({ operationId: OP });
    expect(result.jobId).toBe(OP);
    expect(result.migrationStatus).toBe("Active");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(OPERATION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("containersCancelMigration posts to the operation results path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...MIGRATION_RESULT, migrationStatus: "Rollback" }, 202));
    const client = newClient(fetch);
    const result = await client.containersCancelMigration({ operationId: OP });
    expect(result.migrationStatus).toBe("Rollback");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(OPERATION_PATH);
    expect(calls[0]?.body).toBeNull();
  });

  test("containersList sends Intent, MaxCount and StartIndex query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const client = newClient(fetch);
    const containers = await client.containersList({
      shareName: SHARE,
      intent: "Migration",
      maxCount: 1000,
      startIndex: 0,
    });
    expect(containers).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(CONTAINERS_PATH);
    expect(url.searchParams.get("Intent")).toBe("Migration");
    expect(url.searchParams.get("MaxCount")).toBe("1000");
    expect(url.searchParams.get("StartIndex")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
  });

  test("containersListDestinationShares returns the candidate shares", async () => {
    const shares = [
      {
        id: "share-1",
        name: "SU1_ObjStore_2",
        type: "Microsoft.Storage.Admin/farms/shares",
        properties: { shareName: "SU1_ObjStore_2", healthStatus: "Healthy", freeCapacity: 1024 },
      },
    ];
    const { fetch, calls } = mockFetch(() => json(shares));
    const client = newClient(fetch);
    const result = await client.containersListDestinationShares({ shareName: SHARE });
    expect(result).toHaveLength(1);
    expect(result[0]?.properties?.healthStatus).toBe("Healthy");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DESTINATIONS_PATH);
  });

  test("containersMigrate posts the migration parameters as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(MIGRATION_RESULT));
    const client = newClient(fetch);
    const body = {
      storageAccountName: "StorageAccountName1",
      containerName: "ContainerName1",
      destinationShareUncPath: "\\\\192.168.1.1\\DestinationShare",
    };
    await client.containersMigrate({ shareName: SHARE, body });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(MIGRATE_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("sends the bearer token and requires path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(MIGRATION_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value", subscriptionId: SUB, farmId: FARM });
    await client.containersMigrationStatus({ operationId: OP });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const missing = new OrchidClient({ fetch });
    await expect(missing.containersMigrationStatus({ operationId: OP })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(MIGRATION_RESULT)
    );
    const client = newClient(fetch, { maxRetries: 2 });
    const result = await client.containersMigrationStatus({ operationId: OP });
    expect(result.jobId).toBe(OP);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = newClient(fetch, { maxRetries: 1 });
    const error = await client.containersList({ shareName: SHARE, intent: "Migration" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = newClient(fetch, { maxRetries: 3 });
    await expect(client.containersMigrationStatus({ operationId: OP })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = newClient(fetch);
    await expect(client.containersMigrationStatus({ operationId: OP })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const { fetch, calls } = mockFetch(() => json(MIGRATION_RESULT));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      farmId: FARM,
      headers: { "x-bad": "a\r\nb" },
    });
    await expect(client.containersMigrationStatus({ operationId: OP })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
    const ftp = createClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, farmId: FARM, maxRetries: 0 });
    await expect(
      client.containersMigrationStatus({ operationId: OP }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("containers_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const tools = createMcpTools(
      new OrchidClient({ fetch, subscriptionId: SUB, farmId: FARM })
    );
    const tool = tools.find((entry) => entry.name === "containers_list");
    if (!tool) {
      throw new Error("containers_list tool missing");
    }
    const result = await tool.handler({ shareName: SHARE, intent: "Migration" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONTAINER_LIST));
    expect(calls).toHaveLength(1);
  });

  test("migrate handler posts the migration body", async () => {
    const { fetch, calls } = mockFetch(() => json(MIGRATION_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, farmId: FARM }));
    const result = await server.callTool("containers_migrate", {
      shareName: SHARE,
      storageAccountName: "StorageAccountName1",
      containerName: "ContainerName1",
      destinationShareUncPath: "\\\\192.168.1.1\\DestinationShare",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      storageAccountName: "StorageAccountName1",
      containerName: "ContainerName1",
      destinationShareUncPath: "\\\\192.168.1.1\\DestinationShare",
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, farmId: FARM }));
    const invalid = await server.callTool("containers_migration_status", { operationId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("containers_migration_status", { operationId: OP });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
