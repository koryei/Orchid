import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkspaceSettingsClient,
  createClient,
  type FetchLike,
  type WorkspaceSetting,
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
const SETTING_NAME = "default";
const WORKSPACE_ID =
  "/subscriptions/c4930e90-cd72-4aa5-93e9-2d081d129569/resourceGroups/myRg/providers/Microsoft.OperationalInsights/workspaces/myWorkspace";
const SETTING: WorkspaceSetting = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/workspaceSettings/${SETTING_NAME}`,
  name: SETTING_NAME,
  type: "Microsoft.Security/workspaceSettings",
  properties: { scope: `/subscriptions/${SUBSCRIPTION}`, workspaceId: WORKSPACE_ID },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      "PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("WorkspaceSettingsClient", () => {
  test("listWorkspaceSettings targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [SETTING], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WorkspaceSettingsClient({ fetch, token: "secret-token" });
    const result = await client.listWorkspaceSettings(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/workspaceSettings`);
    expect(url.searchParams.get("api-version")).toBe("2017-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getWorkspaceSetting encodes the setting name in the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTING));
    const client = createClient({ fetch });
    const result = await client.getWorkspaceSetting(SUBSCRIPTION, "my setting");
    expect(result).toEqual(SETTING);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/workspaceSettings/my%20setting`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createWorkspaceSetting sends a JSON body via PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTING));
    const client = createClient({ fetch });
    const created = await client.createWorkspaceSetting(SUBSCRIPTION, SETTING_NAME, SETTING);
    expect(created).toEqual(SETTING);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SETTING);
  });

  test("updateWorkspaceSetting sends a JSON body via PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTING));
    const client = createClient({ fetch });
    const updated = await client.updateWorkspaceSetting(SUBSCRIPTION, SETTING_NAME, SETTING);
    expect(updated).toEqual(SETTING);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SETTING);
  });

  test("deleteWorkspaceSetting resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteWorkspaceSetting(SUBSCRIPTION, SETTING_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/workspaceSettings/${SETTING_NAME}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [SETTING] })
    );
    const client = new WorkspaceSettingsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkspaceSettings(SUBSCRIPTION)).resolves.toEqual({ value: [SETTING] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new WorkspaceSettingsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listWorkspaceSettings(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new WorkspaceSettingsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getWorkspaceSetting(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new WorkspaceSettingsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listWorkspaceSettings(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new WorkspaceSettingsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("workspace_settings_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SETTING] }));
    const tools = createMcpTools(new WorkspaceSettingsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workspace_settings_list");
    if (!tool) {
      throw new Error("workspace_settings_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [SETTING] }));
  });

  test("workspace_settings_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new WorkspaceSettingsClient({ fetch }));
    const invalid = await server.callTool("workspace_settings_get", {
      subscriptionId: SUBSCRIPTION,
      workspaceSettingName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspace_settings_get", {
      subscriptionId: SUBSCRIPTION,
      workspaceSettingName: SETTING_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("workspace_settings_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SETTING));
    const server = createMcpServer(new WorkspaceSettingsClient({ fetch }));
    const result = await server.callTool("workspace_settings_create", {
      subscriptionId: SUBSCRIPTION,
      workspaceSettingName: SETTING_NAME,
      body: { properties: { scope: `/subscriptions/${SUBSCRIPTION}`, workspaceId: WORKSPACE_ID } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { scope: `/subscriptions/${SUBSCRIPTION}`, workspaceId: WORKSPACE_ID },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
