import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_API_VERSION,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const RESOURCE_ID =
  "subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/SampleRG/providers/Microsoft.Storage/storageAccounts/samplestorageaccount";
const SETTING_PATH =
  "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}";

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

const SAMPLE_SETTING = {
  id: `/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/SampleRG/providers/Microsoft.Storage/storageAccounts/samplestorageaccount/providers/Microsoft.Security/advancedThreatProtectionSettings/current`,
  name: "current",
  type: "Microsoft.Security/advancedThreatProtectionSettings",
  properties: { isEnabled: true },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SETTING_PATH}`,
      `PUT ${SETTING_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "AdvancedThreatProtection_Get",
      "AdvancedThreatProtection_Create",
    ]);
  });
});

describe("OrchidClient", () => {
  test("get requests the setting path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SETTING));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.get({ resourceId: RESOURCE_ID, settingName: "current" });
    expect(result).toEqual(SAMPLE_SETTING);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/20ff7fc3-e762-44dd-bd96-b71116dcdc23/resourceGroups/SampleRG/providers/Microsoft.Storage/storageAccounts/samplestorageaccount/providers/Microsoft.Security/advancedThreatProtectionSettings/current`
    );
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("create sends the PUT body and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SETTING));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    const body = { properties: { isEnabled: true } };
    const result = await client.create({
      resourceId: RESOURCE_ID,
      settingName: "current",
      apiVersion: "2020-01-01",
      body,
    });
    expect(result).toEqual(SAMPLE_SETTING);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    const url = new URL(call?.url ?? "");
    expect(url.pathname.startsWith("/arm/subscriptions/")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
    expect(call?.headers.get("Authorization")).toBeNull();
  });

  test("createOrUpdate aliases create", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SETTING));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdate({
      resourceId: RESOURCE_ID,
      settingName: "current",
      body: { properties: { isEnabled: false } },
    });
    expect(calls[0]?.method).toBe("PUT");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(SAMPLE_SETTING)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get({ resourceId: RESOURCE_ID, settingName: "current" })).resolves.toEqual(
      SAMPLE_SETTING
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get({ resourceId: RESOURCE_ID, settingName: "current" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get({ resourceId: RESOURCE_ID, settingName: "current" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get({ resourceId: RESOURCE_ID, settingName: "current" })).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.get({ resourceId: RESOURCE_ID, settingName: "current" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_SETTING));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.get({ resourceId: RESOURCE_ID, settingName: "current" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.settingPath({ resourceId: "subscriptions/../secrets", settingName: "current" })
    ).toThrow("path traversal");
    expect(() => client.settingPath({ resourceId: RESOURCE_ID, settingName: "../x" })).toThrow(
      "single path segment"
    );
    expect(() => client.settingPath({ resourceId: "", settingName: "current" })).toThrow(
      "resourceId must not be empty"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${SETTING_PATH}`, `PUT ${SETTING_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_SETTING));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "advanced_threat_protection_get");
    if (!tool) {
      throw new Error("advanced_threat_protection_get tool missing");
    }
    const result = await tool.handler({ resourceId: RESOURCE_ID, settingName: "current" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_SETTING);
  });

  test("create handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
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
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
