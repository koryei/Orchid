import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VaultUsagesClient,
  createClient,
  type FetchLike,
  type VaultUsageList,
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

const SUBSCRIPTION = "77777777-b0c6-47a2-b37c-d8e65a629c18";
const RESOURCE_GROUP = "Default-RecoveryServices-ResourceGroup";
const VAULT = "swaggerExample";
const USAGES_PATH = `/Subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT}/usages`;

const USAGES_PAYLOAD: VaultUsageList = {
  value: [
    {
      currentValue: 6,
      limit: -1,
      name: { localizedValue: "Backup management servers", value: "MABContainersCount" },
      unit: "Count",
    },
    {
      currentValue: 5,
      limit: -1,
      name: { localizedValue: "Protected Instances", value: "ManagedInstances" },
      quotaPeriod: "P1D",
      unit: "Count",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/usages",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Usages_ListByVaults");
  });
});

describe("VaultUsagesClient", () => {
  test("listUsagesByVault targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAYLOAD));
    const client = new VaultUsagesClient({ fetch, token: "secret-token" });
    const result = await client.listUsagesByVault({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vaultName: VAULT,
    });
    expect(result).toEqual(USAGES_PAYLOAD);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(USAGES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("honours custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test",
      apiVersion: "2099-01-01",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.listUsagesByVault({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vaultName: VAULT,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(USAGES_PAYLOAD)
    );
    const client = new VaultUsagesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listUsagesByVault({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        vaultName: VAULT,
      })
    ).resolves.toEqual(USAGES_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 persists", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new VaultUsagesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listUsagesByVault({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        vaultName: VAULT,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new VaultUsagesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listUsagesByVault({
        subscriptionId: "..",
        resourceGroupName: RESOURCE_GROUP,
        vaultName: VAULT,
      })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new VaultUsagesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listUsagesByVault({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        vaultName: VAULT,
      })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new VaultUsagesClient({ baseUrl: "ftp://example.test" }).buildUrl("/usages")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new VaultUsagesClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "x-test": "value\r\nInjected: 1" },
    });
    await expect(
      client.listUsagesByVault({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        vaultName: VAULT,
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usages_list_by_vaults handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAYLOAD));
    const tools = createMcpTools(new VaultUsagesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list_by_vaults");
    if (!tool) {
      throw new Error("usages_list_by_vaults tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vaultName: VAULT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USAGES_PAYLOAD));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(USAGES_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new VaultUsagesClient({ fetch }));
    const invalid = await server.callTool("usages_list_by_vaults", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list_by_vaults", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vaultName: VAULT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
