import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BACKUP_LOCATIONS_PATH,
  BACKUP_LOCATION_PATH,
  CREATE_BACKUP_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Backup,
  type BackupLocation,
  type BackupLocationList,
  type FetchLike,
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

const LOCATION: BackupLocation = {
  id: "/subscriptions/subid/resourceGroups/System.local/providers/Microsoft.Backup.Admin/backupLocations/local",
  location: "local",
  name: "local",
  tags: {},
  type: "Microsoft.Backup.Admin/backupLocations",
  properties: {
    externalStoreDefault: {
      availableCapacity: "29.6 TB",
      backupFrequencyInHours: 10,
      backupRetentionPeriodInDays: 6,
      encryptionCertThumbprint: "BDB07F879C1F1A05B74EB43AEAF5E5B5F84DCEA8",
      isBackupSchedulerEnabled: false,
      lastBackupTime: "2018-08-28T07:47:11.3081476Z",
      nextBackupTime: "2018-08-28T17:26:00.9454387Z",
      path: "\\\\su1fileserver\\SU1_Infrastructure_2\\BackupStore",
      userName: "azurestack\\azurestackadmin",
    },
  },
};

const LOCATION_LIST: BackupLocationList = { value: [LOCATION] };

const BACKUP: Backup = {
  id: "/subscriptions/subid/resourceGroups/system.local/providers/Microsoft.Backup.Admin/backupLocations/local/backups/64e8625a",
  location: "local",
  name: "local/64e8625a",
  tags: {},
  type: "Microsoft.Backup.Admin/backupLocations/backups",
  properties: {
    backupInfo: {
      backupDataVersion: "1.0.1",
      createdDateTime: "2018-08-28T07:47:11.3081476Z",
      deploymentID: "d3236bc0-6a46-4877-a9da-6fe69e9661df",
      isCloudRecoveryReady: true,
      roleStatus: [{ roleName: "NRP", status: "Succeeded" }],
      stampVersion: "1.1809.0.25",
      status: "Succeeded",
      timeTakenToCreate: "PT20M48.5970829S",
    },
  },
};

const TARGET = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "System.local",
  location: "local",
};

const LIST_TARGET = {
  subscriptionId: TARGET.subscriptionId,
  resourceGroupName: TARGET.resourceGroupName,
};

const CONCRETE_COLLECTION =
  "/subscriptions/11111111-2222-3333-4444-555555555555/resourcegroups/System.local" +
  "/providers/Microsoft.Backup.Admin/backupLocations";

const CONCRETE_LOCATION = `${CONCRETE_COLLECTION}/local`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${BACKUP_LOCATIONS_PATH}`,
      `GET ${BACKUP_LOCATION_PATH}`,
      `PUT ${BACKUP_LOCATION_PATH}`,
      `POST ${CREATE_BACKUP_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backupLocationsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.backupLocationsList(LIST_TARGET);
    expect(result).toEqual(LOCATION_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backupLocationsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.backupLocationsGet({ ...TARGET, location: "local region" });
    expect(result).toEqual(LOCATION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_COLLECTION}/local%20region`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("backupLocationsUpdate sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const body: BackupLocation = {
      properties: { externalStoreDefault: { backupFrequencyInHours: 12 } },
    };
    const result = await client.backupLocationsUpdate({ ...TARGET, body });
    expect(result).toEqual(LOCATION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_LOCATION);
  });

  test("backupLocationsCreateBackup posts to createBackup", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUP, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.backupLocationsCreateBackup(TARGET);
    expect(result).toEqual(BACKUP);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONCRETE_LOCATION}/createBackup`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(LOCATION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backupLocationsList(LIST_TARGET)).resolves.toEqual(LOCATION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backupLocationsGet(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backupLocationsList(LIST_TARGET)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backupLocationsList(LIST_TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backupLocations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.backupLocationsGet({ ...TARGET, location: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.backupLocationsGet({ ...TARGET, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/backupLocations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const client = new OrchidClient({ fetch });
    await expect(client.backupLocationsList(LIST_TARGET, { signal: undefined })).resolves.toEqual(
      LOCATION_LIST
    );
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.backupLocationsList(LIST_TARGET)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(1);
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
      client.backupLocationsList(LIST_TARGET, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${BACKUP_LOCATIONS_PATH}`,
      `GET ${BACKUP_LOCATION_PATH}`,
      `PUT ${BACKUP_LOCATION_PATH}`,
      `POST ${CREATE_BACKUP_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backup_locations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_locations_list");
    if (!tool) {
      throw new Error("backup_locations_list tool missing");
    }
    const result = await tool.handler(LIST_TARGET);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOCATION_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_COLLECTION);
  });

  test("backup_locations_get and createBackup handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/createBackup") ? json(BACKUP) : json(LOCATION)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("backup_locations_get", TARGET);
    expect(got.isError).toBeUndefined();
    expect(got.content[0]?.text).toBe(JSON.stringify(LOCATION));
    const created = await server.callTool("backup_locations_create_backup", TARGET);
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe(JSON.stringify(BACKUP));
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([CONCRETE_LOCATION, `${CONCRETE_LOCATION}/createBackup`]);
  });

  test("backup_locations_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION, 202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const body = { properties: { externalStoreDefault: { backupFrequencyInHours: 4 } } };
    const result = await server.callTool("backup_locations_update", { ...TARGET, body });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backup_locations_get", {
      subscriptionId: TARGET.subscriptionId,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("backup_locations_get", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(LOCATION_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(4);
    expect(server.tools).toHaveLength(4);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("backup_locations_list", LIST_TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOCATION_LIST));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("backup_locations_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
