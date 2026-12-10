import { describe, expect, test } from "bun:test";
import {
  BACKUPS_PATH,
  BACKUP_PATH,
  BACKUP_RESTORE_PATH,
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
const BACKUP_NAME = "de038ae0-294d-468d-90a1-fbe5ae028ce2";

const BACKUP: Backup = {
  id:
    `/subscriptions/${SUBSCRIPTION}/resourceGroups/System.local/providers/` +
    `Microsoft.Backup.Admin/backupLocations/local/backups/${BACKUP_NAME}`,
  location: "local",
  name: BACKUP_NAME,
  tags: {},
  type: "Microsoft.Backup.Admin/backupLocations/backups",
  properties: {
    backupInfo: {
      backupId: BACKUP_NAME,
      createdDateTime: "2018-02-16T16:06:10.1160531Z",
      roleStatus: [{ roleName: "NRP", status: "Succeeded" }],
      status: "Succeeded",
      timeTakenToCreate: "PT5M1.5611298S",
    },
  },
};

const BACKUPS: BackupList = { value: [BACKUP] };

const TARGET = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "System.local",
  location: "local",
};

const TARGET_BACKUP = { ...TARGET, backup: BACKUP_NAME };

const COLLECTION_PATH =
  `/subscriptions/${SUBSCRIPTION}/resourcegroups/System.local/providers/` +
  "Microsoft.Backup.Admin/backupLocations/local/backups";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${BACKUPS_PATH}`,
      `GET ${BACKUP_PATH}`,
      `POST ${BACKUP_RESTORE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backupsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUPS));
    const client = new OrchidClient({ fetch });
    const result = await client.backupsList(TARGET);
    expect(result).toEqual(BACKUPS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backupsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUP));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.backupsGet({ ...TARGET_BACKUP, location: "local region" });
    expect(result).toEqual(BACKUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/System.local/providers/` +
        `Microsoft.Backup.Admin/backupLocations/local%20region/backups/${BACKUP_NAME}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("backupsRestore issues a POST without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.backupsRestore(TARGET_BACKUP);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/${BACKUP_NAME}/restore`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUPS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.backupsList(TARGET);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(BACKUPS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backupsList(TARGET)).resolves.toEqual(BACKUPS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backupsList(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backupsGet(TARGET_BACKUP)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backupsList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backups")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.backupsList({ ...TARGET, location: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.backupsGet({ ...TARGET_BACKUP, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/backups/{backup}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUPS));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.backupsList(TARGET)).rejects.toThrow("Invalid CRLF sequence");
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
    await expect(client.backupsList(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${BACKUPS_PATH}`,
      `GET ${BACKUP_PATH}`,
      `POST ${BACKUP_RESTORE_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes the matching SDK call", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "POST") {
        return new Response(null, { status: 202 });
      }
      return url.pathname.endsWith(BACKUP_NAME) ? json(BACKUP) : json(BACKUPS);
    });
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const list = await (byName.get("backups_list")?.handler(TARGET) ??
      Promise.reject(new Error("backups_list tool missing")));
    expect(list.isError).toBeUndefined();
    expect(list.content[0]?.text).toBe(JSON.stringify(BACKUPS));
    const get = await (byName.get("backups_get")?.handler(TARGET_BACKUP) ??
      Promise.reject(new Error("backups_get tool missing")));
    expect(get.content[0]?.text).toBe(JSON.stringify(BACKUP));
    const restore = await (byName.get("backups_restore")?.handler(TARGET_BACKUP) ??
      Promise.reject(new Error("backups_restore tool missing")));
    expect(restore.isError).toBeUndefined();
    expect(restore.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(COLLECTION_PATH);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backups_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("backups_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(BACKUPS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(3);
    expect(server.tools).toHaveLength(3);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("backups_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(BACKUPS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKUPS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("backups_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
