import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, type McpTool } from "../src/mcp";
import { jsonResponse, startMock, type MockServer } from "./chaos-server";

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg", accountName: "sampleacct" };
const RESOURCE = { id: "/x", name: "sampleacct", type: "Microsoft.Batch/batchAccounts" };

let server: MockServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

describe("stateful mock lifecycle", () => {
  test("a created account is then readable and deletable", async () => {
    const store = new Map<string, unknown>();
    server = startMock((call) => {
      const key = call.pathname;
      if (call.method === "PUT") {
        const stored = { ...RESOURCE, properties: { provisioningState: "Succeeded" } };
        store.set(key, stored);
        return jsonResponse(stored, 201);
      }
      if (call.method === "GET") {
        const found = store.get(key);
        return found === undefined ? jsonResponse({ code: "NotFound" }, 404) : jsonResponse(found);
      }
      if (call.method === "DELETE") {
        store.delete(key);
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ code: "MethodNotAllowed" }, 405);
    });
    const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
    await expect(client.batchAccountGet(SCOPE)).rejects.toThrow("HTTP 404");
    const created = await client.batchAccountCreate(SCOPE, { location: "japaneast" });
    expect(created.properties?.provisioningState).toBe("Succeeded");
    await expect(client.batchAccountGet(SCOPE)).resolves.toEqual(created);
    await expect(client.batchAccountDelete(SCOPE)).resolves.toBeUndefined();
    await expect(client.batchAccountGet(SCOPE)).rejects.toThrow("HTTP 404");
    expect(server.calls).toHaveLength(5);
  });

  test("listing paginates through a cursor without drift", async () => {
    server = startMock((call) => {
      const page = Number(new URL(call.url).searchParams.get("maxresults") ?? "0");
      if (page >= 3) {
        return jsonResponse({ value: [] });
      }
      return jsonResponse({ value: [{ name: `pool-${page}` }] });
    });
    const client = new OrchidClient({ baseUrl: server.origin });
    const names: string[] = [];
    for (let page = 0; page < 4; page += 1) {
      const result = await client.poolListByBatchAccount({ ...SCOPE, maxresults: page });
      for (const pool of result.value ?? []) {
        names.push(pool.name ?? "");
      }
    }
    expect(names).toEqual(["pool-0", "pool-1", "pool-2"]);
    expect(server.calls).toHaveLength(4);
  });

  test("a stateful conflict on create is surfaced as an ApiError", async () => {
    server = startMock(() => jsonResponse({ code: "ResourceAlreadyExists" }, 409));
    const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
    await expect(client.poolCreate({ ...SCOPE, poolName: "testpool" }, {})).rejects.toThrow("HTTP 409");
    expect(server.calls).toHaveLength(1);
  });
});

const SDK_PARAMS = {
  ...SCOPE,
  locationName: "japaneast",
  applicationId: "app1",
  version: "1.0",
  certificateName: "SHA1-abc",
  poolName: "testpool",
  ifMatch: "*",
  ifNoneMatch: "*",
  maxresults: 1,
  select: "properties",
  filter: "startswith(name, 'a')",
};

/** Maps an operationId to the SDK method name (`Pool_StopResize` -> `poolStopResize`). */
function methodName(operationId: string): string {
  const [resource, action] = operationId.split("_");
  const head = (resource ?? "").charAt(0).toLowerCase() + (resource ?? "").slice(1);
  if (action === undefined || action.length === 0) {
    return head;
  }
  return `${head}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

/** Sample value of every path parameter used by the OpenAPI document. */
const PARAM_SAMPLES: Record<string, string> = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  accountName: "sampleacct",
  locationName: "japaneast",
  applicationId: "app1",
  version: "1.0",
  certificateName: "SHA1-abc",
  poolName: "testpool",
};

/** Required non-path input of the tools whose schema demands more than a scope. */
const TOOL_EXTRAS: Record<string, Record<string, unknown>> = {
  location_check_name_availability: { name: "sampleacct" },
  application_package_activate: { format: "zip" },
  batch_account_regenerate_key: { keyName: "Primary" },
  batch_account_create: { location: "japaneast", body: {} },
  batch_account_update: { body: {} },
  application_create: { body: {} },
  application_update: { body: {} },
  certificate_create: { body: {} },
  certificate_update: { body: {} },
  pool_create: { body: {} },
  pool_update: { body: {} },
};

/** Builds a valid tool input from the path template plus the extra fields. */
function toolInput(tool: McpTool): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    input[name] = PARAM_SAMPLES[name];
  }
  return { ...input, ...(TOOL_EXTRAS[tool.name] ?? {}) };
}

describe("full surface dispatch", () => {
  test("every SDK endpoint dispatches through the generic request path", async () => {
    server = startMock(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
    for (const endpoint of SDK_ENDPOINTS) {
      const candidate = (client as unknown as Record<string, unknown>)[methodName(endpoint.operationId)];
      expect(typeof candidate).toBe("function");
      const call = (candidate as (a: unknown, b: unknown) => Promise<unknown>).bind(client);
      await expect(call(SDK_PARAMS, {})).resolves.toEqual({ ok: true });
    }
    expect(server.calls).toHaveLength(SDK_ENDPOINTS.length);
    const seen = new Set(server.calls.map((call) => `${call.method} ${call.pathname}`));
    expect(seen.size).toBe(SDK_ENDPOINTS.length);
  });

  test("every MCP tool rejects hostile input and dispatches valid input", async () => {
    server = startMock(() => jsonResponse({ ok: true }));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.origin, maxRetries: 0 }));
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
      const input = toolInput(tool);
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
      const result = await mcp.callTool(tool.name, input);
      expect(result.isError).toBeUndefined();
    }
    expect(server.calls).toHaveLength(MCP_TOOLS.length);
  });

  test("an MCP tool rejects unknown fields and reports transport failures", async () => {
    server = startMock(() => jsonResponse({ code: "Forbidden" }, 403));
    const mcp = createMcpServer(new OrchidClient({ baseUrl: server.origin, maxRetries: 0 }));
    const strict = await mcp.callTool("pool_get", { ...SCOPE, poolName: "testpool", extra: true });
    expect(strict.isError).toBe(true);
    expect(strict.content[0]?.text).toContain("Invalid input");
    const failureResult = await mcp.callTool("pool_get", { ...SCOPE, poolName: "testpool" });
    expect(failureResult.isError).toBe(true);
    expect(failureResult.content[0]?.text.startsWith("403:")).toBe(true);
  });
});
