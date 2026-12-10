import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AutoProvisioningSettingsClient,
  SDK_ENDPOINTS,
  createClient,
  type AutoProvisioningSetting,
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const SETTINGS_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings";
const SETTINGS_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/autoProvisioningSettings`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SETTINGS_TEMPLATE}`,
      `GET ${SETTINGS_TEMPLATE}/{settingName}`,
      `PUT ${SETTINGS_TEMPLATE}/{settingName}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "AutoProvisioningSettings_List",
      "AutoProvisioningSettings_Get",
      "AutoProvisioningSettings_Create",
    ]);
  });
});

describe("AutoProvisioningSettingsClient", () => {
  test("listAutoProvisioningSettings targets the management host with api-version", async () => {
    const payload = {
      value: [{ id: "id-1", name: "default", type: "Microsoft.Security/autoProvisioningSettings" }],
      nextLink: "https://management.azure.com/next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AutoProvisioningSettingsClient({ fetch, token: "secret-token" });
    const result = await client.listAutoProvisioningSettings(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SETTINGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getAutoProvisioningSetting encodes the settingName path segment", async () => {
    const payload: AutoProvisioningSetting = {
      id: "id-1",
      name: "default",
      properties: { autoProvision: "On" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getAutoProvisioningSetting(SUBSCRIPTION, "default");
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SETTINGS_PATH}/default`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createAutoProvisioningSetting sends a JSON PUT body", async () => {
    const body: AutoProvisioningSetting = { properties: { autoProvision: "Off" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "default" }));
    const client = new AutoProvisioningSettingsClient({ fetch });
    const created = await client.createAutoProvisioningSetting(SUBSCRIPTION, "default", body);
    expect(created.name).toBe("default");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const settings = { value: [{ name: "default" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(settings)
    );
    const client = new AutoProvisioningSettingsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAutoProvisioningSettings(SUBSCRIPTION)).resolves.toEqual(settings);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new AutoProvisioningSettingsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAutoProvisioningSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AutoProvisioningSettingsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAutoProvisioningSetting(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getAutoProvisioningSetting("", "default")).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new AutoProvisioningSettingsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAutoProvisioningSettings(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new AutoProvisioningSettingsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("forwards an already-aborted caller signal to the request", async () => {
    const { fetch } = mockFetch((_url, init) => {
      if (init?.signal?.aborted) {
        throw new Error("aborted by caller");
      }
      return json({ value: [] });
    });
    const controller = new AbortController();
    controller.abort();
    const client = new AutoProvisioningSettingsClient({ fetch, maxRetries: 0 });
    await expect(
      client.listAutoProvisioningSettings(SUBSCRIPTION, { signal: controller.signal })
    ).rejects.toThrow("aborted by caller");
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

  test("auto_provisioning_settings_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "default" }] }));
    const tools = createMcpTools(new AutoProvisioningSettingsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "auto_provisioning_settings_list");
    if (!tool) {
      throw new Error("auto_provisioning_settings_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"default\"}]}");
  });

  test("auto_provisioning_settings_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AutoProvisioningSettingsClient({ fetch }));
    const invalid = await server.callTool("auto_provisioning_settings_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("auto_provisioning_settings_get", {
      subscriptionId: SUBSCRIPTION,
      settingName: "default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("auto_provisioning_settings_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { autoProvision: "On" } }));
    const server = createMcpServer(new AutoProvisioningSettingsClient({ fetch }));
    const result = await server.callTool("auto_provisioning_settings_create", {
      subscriptionId: SUBSCRIPTION,
      settingName: "default",
      body: { properties: { autoProvision: "On" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { autoProvision: "On" } });

    const rejected = await server.callTool("auto_provisioning_settings_create", {
      subscriptionId: SUBSCRIPTION,
      settingName: "default",
      body: { properties: { autoProvision: "Maybe" } },
    });
    expect(rejected.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
