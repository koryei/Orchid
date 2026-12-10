import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = init?.body === undefined || init?.body === null ? undefined : String(init.body);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const scope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "testRG",
  vaultName: "testVault",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(25);
    expect(keys).toContain(
      "GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupEngines"
    );
    expect(keys).toContain(
      "PUT /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupstorageconfig/vaultstorageconfig"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("backupEnginesList builds the vault URL with api-version and OData filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "testServer" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.backupEnginesList({ ...scope, filter: "backupManagementType eq 'DPM'" });
    expect(result).toEqual({ value: [{ name: "testServer" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/Subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/testRG/providers/Microsoft.RecoveryServices/vaults/testVault/backupEngines"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(url.searchParams.get("$filter")).toBe("backupManagementType eq 'DPM'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("backupEnginesGet encodes path parameters and honours a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testServer" }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.backupEnginesGet({ ...scope, backupEngineName: "server/one", apiVersion: "2017-07-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/backupEngines/server%2Fone")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2017-07-01");
  });

  test("protectionContainersRegister sends a PUT with a JSON body", async () => {
    const payload = { properties: { friendlyName: "testSQL" } };
    const { fetch, calls } = mockFetch(() => json({ name: "VMAppContainer;Compute;testRG;testSQL" }, 202));
    const client = new OrchidClient({ fetch });
    await client.protectionContainersRegister(
      { ...scope, fabricName: "Azure", containerName: "VMAppContainer;Compute;testRG;testSQL" },
      payload
    );
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(payload);
    expect(
      new URL(call?.url ?? "").pathname.endsWith("/protectionContainers/VMAppContainer%3BCompute%3BtestRG%3BtestSQL")
    ).toBe(true);
  });

  test("backupsTrigger posts to the protected item backup path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.backupsTrigger(
      {
        ...scope,
        fabricName: "Azure",
        containerName: "IaasVMContainer;iaasvmcontainerv2;testrg;v1win2012r",
        protectedItemName: "VM;iaasvmcontainerv2;testrg;v1win2012r",
      },
      { properties: { objectType: "IaasVMBackupRequest" } }
    );
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/protectedItems/VM%3Biaasvmcontainerv2%3Btestrg%3Bv1win2012r/backup")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
  });

  test("backupResourceStorageConfigsPatch sends PATCH and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ properties: { storageModelType: "LocallyRedundant", storageTypeState: "Unlocked" } }, 200)
    );
    const client = new OrchidClient({ fetch });
    const result = await client.backupResourceStorageConfigsPatch(scope, {
      properties: { storageModelType: "LocallyRedundant" },
    });
    expect(result).toEqual({
      properties: { storageModelType: "LocallyRedundant", storageTypeState: "Unlocked" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/backupstorageconfig/vaultstorageconfig")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backupProtectableItemsList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.securityPinsGet(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backupProtectionContainersList(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backupEnginesList(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backupEnginesList(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and reports missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backupEngines")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const broken = new OrchidClient({ fetch });
    await expect(
      broken.backupEnginesGet({ ...scope, vaultName: "", backupEngineName: "testServer" })
    ).resolves.toEqual({});
    await expect(
      broken.protectionContainersGet({
        ...scope,
        fabricName: "Azure",
        containerName: "container",
        vaultName: undefined as unknown as string,
      })
    ).rejects.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...scope, fabricName: "Azure", unexpected: true }).success).toBe(false);
    }
  });

  test("backup_engines_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "testServer1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_engines_list");
    if (!tool) {
      throw new Error("backup_engines_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"testServer1"}]}');
  });

  test("protection_containers_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("protection_containers_get", { ...scope, fabricName: "Azure" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("protection_containers_get", {
      ...scope,
      fabricName: "Azure",
      containerName: "storagecontainer;Storage;test-rg;teststorage",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("security_pins_get handler returns the vault PIN payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ securityPIN: "200432", token: "200432" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("security_pins_get", scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ securityPIN: "200432", token: "200432" });
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
