import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementSettingsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetTenantSettingInput,
  ListTenantSettingsInput,
  MCP_TOOLS,
  createGetTenantSettingTool,
  createListTenantSettingsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

type Handler = (call: RecordedCall) => Response | Promise<Response>;

let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
const calls: RecordedCall[] = [];
let queue: Handler[] = [];

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function enqueue(...handlers: Handler[]): void {
  queue = [...handlers];
}

function enqueueJson(body: unknown, status = 200, headers: Record<string, string> = {}): void {
  enqueue(() => json(body, status, headers));
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request: Request): Response | Promise<Response> {
      const call: RecordedCall = {
        url: request.url,
        method: request.method,
        headers: Object.fromEntries(request.headers.entries()),
      };
      calls.push(call);
      const next = queue.shift();
      if (!next) {
        return json({ error: { code: "UnexpectedCall", message: "no handler queued" } }, 500);
      }
      return next(call);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function client(
  options: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): ApiManagementSettingsClient {
  return createClient({ baseUrl, baseDelayMs: 1, ...options });
}

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const SETTINGS_COLLECTION = {
  value: [
    {
      id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/settings/public",
      name: "public",
      type: "Microsoft.ApiManagement/service/settings",
      properties: { settings: { SignIn: "true" } },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const SINGLE_SETTING = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/settings/public",
  name: "public",
  properties: { settings: { SignIn: "true", SignUp: "false" } },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("list_tenant_settings")?.method).toBe("GET");
    expect(findTool("get_tenant_setting")?.method).toBe("GET");
  });
});

describe("ApiManagementSettingsClient", () => {
  test("listTenantSettings builds the ARM path with api-version", async () => {
    enqueueJson(SETTINGS_COLLECTION);
    const result = await client().listTenantSettings(SCOPE);

    expect(result.value?.[0]?.name).toBe("public");
    expect(result.nextLink).toContain("management.azure.com");
    const call = calls[calls.length - 1];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/settings"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  test("listTenantSettings forwards the $filter and a custom api-version", async () => {
    enqueueJson(SETTINGS_COLLECTION);
    await client().listTenantSettings({ ...SCOPE, filter: "name eq 'public'", apiVersion: "2024-01-01" });

    const url = new URL(calls[calls.length - 1]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'public'");
    expect(url.searchParams.get("api-version")).toBe("2024-01-01");
  });

  test("getTenantSetting addresses the settingsType segment", async () => {
    enqueueJson(SINGLE_SETTING);
    const result = await client().getTenantSetting({ ...SCOPE, settingsType: "public" });

    expect(result.properties?.settings?.SignUp).toBe("false");
    const url = new URL(calls[calls.length - 1]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/settings/public"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
  });

  test("getTenantSetting sends a dotted settings type unescaped in the path", async () => {
    enqueueJson(SINGLE_SETTING);
    await client().getTenantSetting({
      ...SCOPE,
      settingsType: "Microsoft.WindowsAzure.ApiManagement.Gateway.Security",
    });

    const url = new URL(calls[calls.length - 1]?.url ?? "");
    expect(url.pathname.endsWith("/settings/Microsoft.WindowsAzure.ApiManagement.Gateway.Security")).toBe(
      true
    );
  });

  test("forwards configured headers to the service", async () => {
    enqueueJson(SINGLE_SETTING);
    await createClient({ baseUrl, headers: { Authorization: "Bearer token-1" } }).getTenantSetting({
      ...SCOPE,
      settingsType: "public",
    });

    expect(calls[calls.length - 1]?.headers.authorization).toBe("Bearer token-1");
  });

  test("rejects a header value containing CRLF before issuing a request", async () => {
    const before = calls.length;
    await expect(
      createClient({ baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } }).listTenantSettings(SCOPE)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls.length).toBe(before);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const before = calls.length;
    enqueueJson({ error: { code: "ResourceNotFound", message: "missing" } }, 404);

    await expect(client().getTenantSetting({ ...SCOPE, settingsType: "public" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(calls.length - before).toBe(1);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const before = calls.length;
    enqueue(
      () => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
      () => json(SETTINGS_COLLECTION)
    );
    const result = await client().listTenantSettings(SCOPE);

    expect(result.value?.length).toBe(1);
    expect(calls.length - before).toBe(2);
  });

  test("retries a 503 response and then succeeds", async () => {
    const before = calls.length;
    enqueue(
      () => json({ error: { code: "ServiceUnavailable" } }, 503),
      () => json(SINGLE_SETTING)
    );
    const result = await client({ maxRetries: 2 }).getTenantSetting({ ...SCOPE, settingsType: "public" });

    expect(result.name).toBe("public");
    expect(calls.length - before).toBe(2);
  });

  test("gives up after the retry budget is exhausted", async () => {
    const before = calls.length;
    enqueue(
      () => json({ error: { code: "ServiceUnavailable" } }, 503),
      () => json({ error: { code: "ServiceUnavailable" } }, 503)
    );

    await expect(
      client({ maxRetries: 1 }).getTenantSetting({ ...SCOPE, settingsType: "public" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(calls.length - before).toBe(2);
  });

  test("aborts a request that exceeds the timeout", async () => {
    enqueue(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => resolve(json(SINGLE_SETTING)), 200);
        })
    );

    await expect(
      client({ timeoutMs: 10, maxRetries: 0 }).getTenantSetting({ ...SCOPE, settingsType: "public" })
    ).rejects.toThrow();
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    enqueue(() => new Response("{not json", { status: 200 }));
    await expect(client().listTenantSettings(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("handles an empty 204-style body without failing", async () => {
    enqueue(() => new Response("", { status: 200 }));
    const result = await client().listTenantSettings(SCOPE);
    expect(result).toBeUndefined();
  });

  test("rejects path traversal in settingsType before issuing a request", async () => {
    const before = calls.length;
    await expect(
      client().getTenantSetting({ ...SCOPE, settingsType: "../secrets" })
    ).rejects.toThrow("Invalid settingsType");
    expect(calls.length).toBe(before);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const before = calls.length;
    await expect(client().listTenantSettings({ ...SCOPE, subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(calls.length).toBe(before);
  });

  test("rejects a base URL with an unsupported protocol", async () => {
    await expect(
      createClient({ baseUrl: "ftp://example.test" }).listTenantSettings(SCOPE)
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("list_tenant_settings validates input and calls the SDK", async () => {
    enqueueJson(SETTINGS_COLLECTION);
    const tool = createListTenantSettingsTool({ baseUrl, baseDelayMs: 1 });
    const parsed = tool.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.length).toBe(1);
    const url = new URL(calls[calls.length - 1]?.url ?? "");
    expect(url.pathname.endsWith("/service/apim-1/settings")).toBe(true);
  });

  test("get_tenant_setting handler calls the SDK with the settings type", async () => {
    enqueueJson(SINGLE_SETTING);
    const tool = createGetTenantSettingTool({ baseUrl, baseDelayMs: 1 });
    const parsed = tool.inputSchema.safeParse({ ...SCOPE, settingsType: "public" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.properties?.settings?.SignIn).toBe("true");
    const url = new URL(calls[calls.length - 1]?.url ?? "");
    expect(url.pathname.endsWith("/settings/public")).toBe(true);
  });

  test("schemas reject empty scope fields and unknown properties", () => {
    expect(ListTenantSettingsInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(false);
    expect(ListTenantSettingsInput.safeParse({ ...SCOPE, extra: true }).success).toBe(false);
    expect(GetTenantSettingInput.safeParse(SCOPE).success).toBe(false);
    expect(GetTenantSettingInput.safeParse({ ...SCOPE, settingsType: "public" }).success).toBe(true);
  });
});
