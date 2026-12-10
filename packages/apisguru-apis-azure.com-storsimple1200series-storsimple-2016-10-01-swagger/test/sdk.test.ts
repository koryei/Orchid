import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SUB_PATH = "/subscriptions/{subscriptionId}";
const SUB_ID = "9eb689cd-7243-43b4-b6f6-5c65cb296641";
const RG = "ResourceGroupForSDKTest";
const MANAGER = "hAzureSDKOperations";
const DEVICE = "HSDK-4XY4FI2IVG";
const MANAGER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.StorSimple/managers/${MANAGER}`;
const DEVICE_PATH = `${MANAGER_PATH}/devices/${DEVICE}`;

const MANAGER_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RG, managerName: MANAGER } as const;
const DEVICE_PARAMS = { ...MANAGER_PARAMS, deviceName: DEVICE } as const;

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations exactly once", () => {
    const specPath = path.join(
      import.meta.dir,
      "../../../specs/valid/apisguru-apis-azure.com-storsimple1200series-storsimple-2016-10-01-swagger.json"
    );
    const spec = JSON.parse(fs.readFileSync(specPath, "utf8")) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const expected: string[] = [];
    for (const [p, ops] of Object.entries(spec.paths)) {
      for (const method of ["get", "post", "put", "patch", "delete"]) {
        if (ops[method]) expected.push(`${method.toUpperCase()} ${p}`);
      }
    }
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual).toHaveLength(expected.length);
    expect([...actual].sort()).toEqual([...expected].sort());
    expect(new Set(actual).size).toBe(actual.length);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("sends bearer auth, api-version and accept headers on a manager list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.call("GET", `${SUB_PATH}/providers/Microsoft.StorSimple/managers`, {
      path: { subscriptionId: SUB_ID },
    });
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.StorSimple/managers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("interpolates device path parameters and forwards the $expand query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEVICE }));
    const client = new OrchidClient({ fetch });
    await client.call("GET", `${MANAGER_PATH}/devices/{deviceName}`, {
      path: DEVICE_PARAMS,
      query: { $expand: "details" },
    });
    expect(calls[0]?.url.pathname).toBe(DEVICE_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("details");
  });

  test("PUT operations serialise the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "share1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.call(
      "PUT",
      `${DEVICE_PATH}/fileservers/{fileServerName}/shares/{shareName}`,
      { path: { ...DEVICE_PARAMS, fileServerName: DEVICE, shareName: "share1" } },
      { properties: { monitoringStatus: "Enabled" } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { monitoringStatus: "Enabled" } });
  });

  test("DELETE tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("DELETE", `${DEVICE_PATH}/backups/{backupName}`, {
      path: { ...DEVICE_PARAMS, backupName: "315c3461" },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", `${MANAGER_PATH}/alerts`, { path: MANAGER_PARAMS })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("GET", `${MANAGER_PATH}/devices`, { path: MANAGER_PARAMS })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.call("GET", `${MANAGER_PATH}/jobs`, { path: MANAGER_PARAMS })).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const second = createClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(second.call("GET", `${MANAGER_PATH}/jobs`, { path: MANAGER_PARAMS })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/managers")).toThrow(
      "Unsupported protocol"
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
    await expect(
      client.call("GET", `${MANAGER_PATH}/metrics`, { path: MANAGER_PARAMS }, undefined, {
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.call("GET", `${MANAGER_PATH}/encryptionSettings/default`, { path: MANAGER_PARAMS });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("devices_list_by_manager handler executes the SDK call and returns JSON text", async () => {
    const payload = { value: [{ name: DEVICE }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("devices_list_by_manager", MANAGER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.url.pathname).toBe(`${MANAGER_PATH}/devices`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managers_get", { subscriptionId: SUB_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managers_get", MANAGER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("dispatches write operations with bodies and query parameters", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "ok" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("storage_domains_create_or_update", {
      ...MANAGER_PARAMS,
      storageDomainName: "sd-fs-HSDK-4XY4FI2IVG",
      body: { properties: { encryptionStatus: "Disabled" } },
    });
    expect(created.isError).toBeUndefined();
    const alerts = await server.callTool("alerts_list_by_manager", {
      ...MANAGER_PARAMS,
      filter: "status eq 'Active'",
    });
    expect(alerts.isError).toBeUndefined();
    const deleted = await server.callTool("backups_delete", {
      ...DEVICE_PARAMS,
      backupName: "315c3461-96ad-41bf-af0b-3a8be5113203",
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
    expect(calls[1]?.url.searchParams.get("$filter")).toBe("status eq 'Active'");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
