import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const VAULT_TEMPLATE =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const VAULT_PATH = `/Subscriptions/${SUB}/resourceGroups/myRG/providers/Microsoft.RecoveryServices/vaults/myVault`;
const REGION_TEMPLATE = "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}";
const REGION_PATH = `/Subscriptions/${SUB}/providers/Microsoft.RecoveryServices/locations/southeastasia`;

const INTENT = {
  id: `${VAULT_PATH}/backupFabrics/Azure/backupProtectionIntent/249D9B07`,
  name: "249D9B07",
  type: "Microsoft.RecoveryServices/vaults/backupProtectionIntent",
  properties: { backupManagementType: "AzureWorkload", protectionState: "Protected" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain(`POST ${REGION_TEMPLATE}/backupPreValidateProtection`);
    expect(keys).toContain(`POST ${REGION_TEMPLATE}/backupStatus`);
    expect(keys).toContain(`POST ${REGION_TEMPLATE}/backupValidateFeatures`);
    expect(keys).toContain(
      `DELETE ${VAULT_TEMPLATE}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}`
    );
    expect(keys).toContain(
      `GET ${VAULT_TEMPLATE}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}`
    );
    expect(keys).toContain(
      `PUT ${VAULT_TEMPLATE}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}`
    );
    expect(keys).toContain(`GET ${VAULT_TEMPLATE}/backupProtectionIntents`);
    expect(keys).toContain(`GET ${VAULT_TEMPLATE}/backupUsageSummaries`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backupUsageSummariesList sends api-version, filter and bearer token", async () => {
    const usage = { value: [{ currentValue: 7, limit: -1, unit: "Count" }] };
    const { fetch, calls } = mockFetch(() => json(usage));
    const client = new OrchidClient({ fetch, accessToken: "token-value", subscriptionId: SUB });
    const result = await client.backupUsageSummariesList({
      resourceGroupName: "myRG",
      vaultName: "myVault",
      filter: "type eq 'BackupProtectedItemCountSummary'",
      skipToken: "page-2",
    });
    expect(result).toEqual(usage);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${VAULT_PATH}/backupUsageSummaries`);
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
    expect(url.searchParams.get("$filter")).toBe("type eq 'BackupProtectedItemCountSummary'");
    expect(url.searchParams.get("$skipToken")).toBe("page-2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("protectionIntentGet encodes path parameters and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(INTENT));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.protectionIntentGet({
      resourceGroupName: "myRG",
      vaultName: "myVault",
      fabricName: "Azure",
      intentObjectName: "vm;iaasvmcontainerv2;chamsrgtest;chamscandel",
      apiVersion: "2017-07-01",
    });
    expect(result).toEqual(INTENT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain(
      "/backupProtectionIntent/vm%3Biaasvmcontainerv2%3Bchamsrgtest%3Bchamscandel"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
  });

  test("protectionIntentCreateOrUpdate sends a JSON body with content-type", async () => {
    const { fetch, calls } = mockFetch(() => json(INTENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const payload = { properties: { policyId: "policy", protectionState: "Protected" } };
    await client.protectionIntentCreateOrUpdate(
      {
        resourceGroupName: "myRG",
        vaultName: "myVault",
        fabricName: "Azure",
        intentObjectName: "intent-1",
      },
      payload
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(payload);
  });

  test("protectionIntentDelete resolves for a 204 no-content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.protectionIntentDelete({
        resourceGroupName: "myRG",
        vaultName: "myVault",
        fabricName: "Azure",
        intentObjectName: "intent-1",
      })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("protectionIntentValidate posts to the region path", async () => {
    const response = { status: "Succeeded" };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.protectionIntentValidate(
      { azureRegion: "southeastasia" },
      { resourceId: "/subscriptions/x/resourceGroups/y/providers/Microsoft.Compute/virtualMachines/vm1" }
    );
    expect(result).toEqual(response);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${REGION_PATH}/backupPreValidateProtection`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const status = { containerName: "iaasvmcontainer;testRg;testVm" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(status)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.backupStatusGet({ azureRegion: "eastus", subscriptionId: SUB }, { resourceId: "x" })
    ).resolves.toEqual(status);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .featureSupportValidate({ azureRegion: "eastus", subscriptionId: SUB }, {})
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.backupProtectionIntentList({ resourceGroupName: "rg", vaultName: "v" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(client.backupProtectionIntentList({ resourceGroupName: "rg", vaultName: "v" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, subscriptionId: SUB });
    await expect(
      client.backupProtectionIntentList({ resourceGroupName: "rg", vaultName: "v" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("requires every templated path parameter", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.protectionIntentGet({ resourceGroupName: "rg", vaultName: "v", fabricName: "Azure", intentObjectName: "i" })
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "x-bad": "a\r\nb" } });
    await expect(client.backupProtectionIntentList({ resourceGroupName: "rg", vaultName: "v" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backup_usage_summaries_list handler executes the SDK call", async () => {
    const usage = { value: [{ currentValue: 1, limit: -1, unit: "Count" }] };
    const { fetch, calls } = mockFetch(() => json(usage));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "backup_usage_summaries_list");
    if (!tool) {
      throw new Error("backup_usage_summaries_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "myRG", vaultName: "myVault" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(usage));
    expect(calls).toHaveLength(1);
  });

  test("protection_intent_create_or_update forwards the body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(INTENT));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("protection_intent_create_or_update", {
      resourceGroupName: "myRG",
      vaultName: "myVault",
      fabricName: "Azure",
      intentObjectName: "intent-1",
      body: { properties: { protectionState: "Protected" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      properties: { protectionState: "Protected" },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backup_status_get", { azureRegion: "eastus", body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backup_status_get", {
      azureRegion: "eastus",
      subscriptionId: SUB,
      body: {},
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
