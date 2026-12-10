import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Backup,
  type BackupList,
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

const BACKUPS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}" +
  "/providers/Microsoft.Backup.Admin/backupLocations/{location}/backups";
const BACKUP_TEMPLATE = `${BACKUPS_TEMPLATE}/{backup}`;
const RESTORE_TEMPLATE = `${BACKUP_TEMPLATE}/restore`;

const BACKUPS_PATH =
  "/subscriptions/sub/resourcegroups/System.local/providers/Microsoft.Backup.Admin/backupLocations/local/backups";
const BACKUP_ID = "64e8625a-8dc0-49df-a195-932901b4be81";
const BACKUP_PATH = `${BACKUPS_PATH}/${BACKUP_ID}`;

const BACKUP: Backup = {
  id: `/subscriptions/sub/resourceGroups/System.local/providers/Microsoft.Backup.Admin/backupLocations/local/backups/${BACKUP_ID}`,
  location: "local",
  name: BACKUP_ID,
  type: "Microsoft.Backup.Admin/backupLocations/backups",
  tags: {},
  properties: {
    backupInfo: {
      backupDataVersion: "1.0.1",
      createdDateTime: "2018-08-28T07:47:11.3081476Z",
      deploymentID: "d3236bc0-6a46-4877-a9da-6fe69e9661df",
      encryptionCertThumbprint: "BDB07F879C1F1A05B74EB43AEAF5E5B5F84DCEA8",
      isCloudRecoveryReady: true,
      roleStatus: [{ roleName: "NRP", status: "Succeeded" }],
      stampVersion: "1.1809.0.25",
      status: "Succeeded",
      timeTakenToCreate: "PT20M48.5970829S",
    },
  },
};

const BACKUP_LIST: BackupList = { value: [BACKUP] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${BACKUPS_TEMPLATE}`,
      `GET ${BACKUP_TEMPLATE}`,
      `POST ${RESTORE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backupsList hits the backups path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.backupsList({
      subscriptionId: "sub",
      resourceGroupName: "System.local",
      location: "local",
    });
    expect(result).toEqual(BACKUP_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(BACKUPS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backupsGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUP));
    const client = createClient({ fetch });
    const result = await client.backupsGet({
      subscriptionId: "sub id",
      resourceGroupName: "System local",
      location: "local",
      backup: BACKUP_ID,
    });
    expect(result).toEqual(BACKUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub%20id/resourcegroups/System%20local/providers/Microsoft.Backup.Admin/backupLocations/local/backups/${BACKUP_ID}`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
  });

  test("backupsGet sends the bearer token header", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.backupsGet({
      subscriptionId: "sub",
      resourceGroupName: "System.local",
      location: "local",
      backup: BACKUP_ID,
      apiVersion: "2018-09-01",
    });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("backupsRestore issues POST with a JSON restore body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.backupsRestore({
      subscriptionId: "sub",
      resourceGroupName: "System.local",
      location: "local",
      backup: BACKUP_ID,
      restoreOptions: { decryptionCertPassword: "pw", roleName: "NRP" },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BACKUP_PATH}/restore`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      decryptionCertPassword: "pw",
      roleName: "NRP",
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BACKUP_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.backupsList({ subscriptionId: "s", resourceGroupName: "rg", location: "local" })
    ).resolves.toEqual(BACKUP_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .backupsList({ subscriptionId: "s", resourceGroupName: "rg", location: "local" })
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
    await expect(
      client.backupsGet({ subscriptionId: "s", resourceGroupName: "rg", location: "local", backup: "b" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.backupsList({ subscriptionId: "s", resourceGroupName: "rg", location: "local" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() =>
      client.backupsList({ subscriptionId: "", resourceGroupName: "rg", location: "local" })
    ).toThrow("Missing required path parameter");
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
      client.backupsList(
        { subscriptionId: "s", resourceGroupName: "rg", location: "local" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(3);
    expect(keys).toContain(`GET ${BACKUPS_TEMPLATE}`);
    expect(keys).toContain(`GET ${BACKUP_TEMPLATE}`);
    expect(keys).toContain(`POST ${RESTORE_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backups_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(BACKUP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backups_list");
    if (!tool) {
      throw new Error("backups_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "System.local",
      location: "local",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BACKUP_LIST));
  });

  test("backups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backups_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("backups_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      location: "local",
      backup: BACKUP_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("backups_restore forwards restore options and reports unknown tools", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("backups_restore", {
      subscriptionId: "sub",
      resourceGroupName: "System.local",
      location: "local",
      backup: BACKUP_ID,
      restoreOptions: { roleName: "NRP" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
