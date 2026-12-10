import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BACKUP_LOCATIONS_PATH,
  BACKUP_LOCATION_CREATE_BACKUP_PATH,
  BACKUP_LOCATION_PATH,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "System.local";
const LOCATION = "local";

const LOCATION_OBJECT: BackupLocation = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Backup.Admin/backupLocations/${LOCATION}`,
  location: LOCATION,
  name: LOCATION,
  tags: {},
  type: "Microsoft.Backup.Admin/backupLocations",
  properties: {
    externalStoreDefault: {
      availableCapacity: "10GB",
      backupFrequencyInHours: 6,
      backupRetentionPeriodInDays: 7,
      isBackupSchedulerEnabled: false,
      path: "\\\\192.168.1.1\\Share",
      userName: "UserName",
    },
  },
};

const LOCATION_LIST: BackupLocationList = {
  nextLink: "https://adminmanagement.local.azurestack.external/next",
  value: [LOCATION_OBJECT],
};

const BACKUP: Backup = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Backup.Admin/backupLocations/${LOCATION}/backups/290b4726`,
  location: LOCATION,
  name: "290b4726",
  properties: {
    backupInfo: {
      backupId: "290b4726",
      createdDateTime: "2018-02-16T23:01:56.2015457Z",
      roleStatus: [{ roleName: "NRP", status: "Succeeded" }],
      status: "Succeeded",
      timeTakenToCreate: "PT4M54.5150429S",
    },
  },
};

const TARGET = { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP };
const TARGET_WITH_LOCATION = { ...TARGET, location: LOCATION };
const CONCRETE_LOCATIONS_PATH =
  `/subscriptions/${SUBSCRIPTION}/resourcegroups/${GROUP}` +
  "/providers/Microsoft.Backup.Admin/backupLocations";
const CONCRETE_LOCATION_PATH = `${CONCRETE_LOCATIONS_PATH}/${LOCATION}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${BACKUP_LOCATIONS_PATH}`,
      `GET ${BACKUP_LOCATION_PATH}`,
      `PUT ${BACKUP_LOCATION_PATH}`,
      `POST ${BACKUP_LOCATION_CREATE_BACKUP_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backupLocationsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.backupLocationsList(TARGET);
    expect(result).toEqual(LOCATION_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_LOCATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backupLocationsGet interpolates path params and honours the apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_OBJECT));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.backupLocationsGet({ ...TARGET_WITH_LOCATION, location: "local region" });
    expect(result).toEqual(LOCATION_OBJECT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LOCATIONS_PATH}/local%20region`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("backupLocationsUpdate sends a JSON body with the PUT method", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_OBJECT, 202));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.backupLocationsUpdate({ ...TARGET_WITH_LOCATION, body: LOCATION_OBJECT });
    expect(result).toEqual(LOCATION_OBJECT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.body).toBe(JSON.stringify(LOCATION_OBJECT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_LOCATION_PATH);
  });

  test("backupLocationsCreateBackup posts to the createBackup action", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUP));
    const client = new OrchidClient({ fetch, maxRetries: 1 });
    const result = await client.backupLocationsCreateBackup(TARGET_WITH_LOCATION);
    expect(result).toEqual(BACKUP);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONCRETE_LOCATION_PATH}/createBackup`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(LOCATION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backupLocationsList(TARGET)).resolves.toEqual(LOCATION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backupLocationsGet(TARGET_WITH_LOCATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors and reports 404", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backupLocationsGet(TARGET_WITH_LOCATION)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backupLocationsList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backupLocations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.backupLocationsGet({ ...TARGET_WITH_LOCATION, location: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.backupLocationsList({ ...TARGET, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/backupLocations/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.backupLocationsList(TARGET)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backupLocationsList(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${BACKUP_LOCATIONS_PATH}`,
      `GET ${BACKUP_LOCATION_PATH}`,
      `PUT ${BACKUP_LOCATION_PATH}`,
      `POST ${BACKUP_LOCATION_CREATE_BACKUP_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes its SDK call", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/createBackup")
        ? json(BACKUP)
        : url.pathname.endsWith(LOCATION)
          ? json(LOCATION_OBJECT)
          : json(LOCATION_LIST)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "backup_locations_list");
    const getTool = tools.find((entry) => entry.name === "backup_locations_get");
    const updateTool = tools.find((entry) => entry.name === "backup_locations_update");
    const backupTool = tools.find((entry) => entry.name === "backup_locations_create_backup");
    if (!listTool || !getTool || !updateTool || !backupTool) {
      throw new Error("MCP tool catalogue is incomplete");
    }
    const listed = await listTool.handler(TARGET);
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify(LOCATION_LIST));
    const fetched = await getTool.handler(TARGET_WITH_LOCATION);
    expect(fetched.content[0]?.text).toBe(JSON.stringify(LOCATION_OBJECT));
    const updated = await updateTool.handler({ ...TARGET_WITH_LOCATION, body: LOCATION_OBJECT });
    expect(updated.content[0]?.text).toBe(JSON.stringify(LOCATION_OBJECT));
    const backed = await backupTool.handler(TARGET_WITH_LOCATION);
    expect(backed.content[0]?.text).toBe(JSON.stringify(BACKUP));
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "POST"]);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("backup_locations_list", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("backup_locations_list", TARGET);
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
    const ok = await server.callTool("backup_locations_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOCATION_LIST));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_OBJECT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_locations_get");
    if (!tool) {
      throw new Error("backup_locations_get tool missing");
    }
    const result = await tool.handler({ ...TARGET_WITH_LOCATION, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
