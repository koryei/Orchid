import { describe, expect, test } from "bun:test";
import {
  AdvancedThreatProtectionClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type AdvancedThreatProtectionSetting,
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

const RESOURCE_ID =
  "/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/SampleRG/providers/Microsoft.Storage/storageAccounts/samplestorageaccount";
const SETTING_PATH = `${RESOURCE_ID}/providers/Microsoft.Security/advancedThreatProtectionSettings/current`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
      "PUT /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AdvancedThreatProtectionClient", () => {
  test("getSetting targets the management host with api-version and decodes JSON", async () => {
    const payload: AdvancedThreatProtectionSetting = {
      id: SETTING_PATH,
      name: "current",
      type: "Microsoft.Security/advancedThreatProtectionSettings",
      properties: { isEnabled: true },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AdvancedThreatProtectionClient({ fetch, token: "secret-token" });
    const result = await client.getSetting(RESOURCE_ID, "current");
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SETTING_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateSetting sends a JSON body with PUT", async () => {
    const body: AdvancedThreatProtectionSetting = { properties: { isEnabled: true } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "current" }));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateSetting(RESOURCE_ID, "current", body);
    expect(result.name).toBe("current");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SETTING_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload: AdvancedThreatProtectionSetting = { properties: { isEnabled: false } };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new AdvancedThreatProtectionClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getSetting(RESOURCE_ID, "current")).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new AdvancedThreatProtectionClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.getSetting(RESOURCE_ID, "current").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AdvancedThreatProtectionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSetting("/subscriptions/../secrets", "current")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getSetting("", "current")).rejects.toThrow("Missing path parameter: resourceId");

    const malformed = new AdvancedThreatProtectionClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getSetting(RESOURCE_ID, "current")).rejects.toThrow("Malformed JSON response");

    expect(() => new AdvancedThreatProtectionClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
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

  test("get tool handler executes the SDK call", async () => {
    const payload: AdvancedThreatProtectionSetting = { properties: { isEnabled: true } };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new AdvancedThreatProtectionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "advanced_threat_protection_get");
    if (!tool) {
      throw new Error("advanced_threat_protection_get tool missing");
    }
    const result = await tool.handler({ resourceId: RESOURCE_ID, settingName: "current" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("create tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AdvancedThreatProtectionClient({ fetch }));
    const invalid = await server.callTool("advanced_threat_protection_create", {
      resourceId: RESOURCE_ID,
      settingName: "current",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("advanced_threat_protection_create", {
      resourceId: RESOURCE_ID,
      settingName: "current",
      body: { properties: { isEnabled: true } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools fail and the server lists both tools", async () => {
    const server = createMcpServer(new AdvancedThreatProtectionClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
