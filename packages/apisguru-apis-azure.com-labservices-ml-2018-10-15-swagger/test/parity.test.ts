import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_ENDPOINTS, MCP_SERVER, MCP_TOOLS, createMcpTools } from "../src/mcp";
import {
  ACCOUNT_PARAMS,
  ACCOUNT_RESOURCE,
  ENV_PARAMS,
  GALLERY_PARAMS,
  LAB_PARAMS,
  LAB_RESOURCE,
  LAB_USER_PARAMS,
  REGIONAL_AVAILABILITY,
  SETTING_PARAMS,
  USER,
  USER_RESOURCE,
} from "./fixtures";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordingFetch(body: unknown = ACCOUNT_RESOURCE): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetch: FetchLike = async (input) => {
    urls.push(String(input));
    return json(body);
  };
  return { fetch, urls };
}

describe("tool catalogue coverage", () => {
  test("every endpoint has exactly one tool with a snake_case name", () => {
    expect(MCP_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z0-9_]+$/.test(name)).toBe(true);
    }
    const operationIds = new Set(MCP_TOOLS.map((tool) => tool.operationId));
    expect(operationIds).toEqual(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)));
  });

  test("every tool schema is strict and rejects a bogus key", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ totallyUnknownKey: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...ACCOUNT_PARAMS, extra: 1 }).success).toBe(false);
      if (tool.path.includes("{")) {
        expect(tool.inputSchema.safeParse({}).success).toBe(false);
      } else {
        expect(tool.inputSchema.safeParse({}).success).toBe(true);
      }
    }
  });

  test("path parameters are required by the generated schemas", () => {
    const get = MCP_TOOLS.find((tool) => tool.name === "lab_accounts_get");
    if (!get) {
      throw new Error("lab_accounts_get missing");
    }
    expect(get.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(get.inputSchema.safeParse({ ...ACCOUNT_PARAMS, labAccountName: "" }).success).toBe(false);
    expect(get.inputSchema.safeParse(ACCOUNT_PARAMS).success).toBe(true);
  });

  test("the subscription schema rejects hostile characters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "lab_accounts_list_by_subscription");
    if (!tool) {
      throw new Error("lab_accounts_list_by_subscription missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: "a/../b" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "ok-id_1.2" }).success).toBe(true);
  });

  test("$top is bounded and apiVersion must look like a date", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "labs_list");
    if (!tool) {
      throw new Error("labs_list missing");
    }
    expect(tool.inputSchema.safeParse({ ...ACCOUNT_PARAMS, $top: 0 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...ACCOUNT_PARAMS, $top: 101 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...ACCOUNT_PARAMS, $top: 5 }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...ACCOUNT_PARAMS, apiVersion: "latest" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...ACCOUNT_PARAMS, apiVersion: "2019-04-01-preview" }).success).toBe(true);
  });
});

describe("tool handlers for the remaining operations", () => {
  test("lab account create, update and regional availability reach their routes", async () => {
    const { fetch, urls } = recordingFetch(REGIONAL_AVAILABILITY);
    const tools = new Map(createMcpTools(new OrchidClient({ fetch })).map((tool) => [tool.name, tool]));
    const order = [
      "lab_accounts_create_or_update",
      "lab_accounts_update",
      "lab_accounts_get_regional_availability",
      "lab_accounts_create_lab",
      "lab_accounts_delete",
      "operations_get",
    ];
    for (const name of order) {
      const tool = tools.get(name);
      if (!tool) {
        throw new Error(`${name} missing`);
      }
      const input =
        name === "lab_accounts_get_regional_availability" || name === "lab_accounts_delete"
          ? { ...ACCOUNT_PARAMS }
          : name === "operations_get"
            ? { subscriptionId: ACCOUNT_PARAMS.subscriptionId, locationName: "westus", operationName: "op-1" }
            : name === "lab_accounts_create_lab"
              ? { ...ACCOUNT_PARAMS, body: { name: "lab" } }
              : { ...ACCOUNT_PARAMS, body: ACCOUNT_RESOURCE };
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(urls).toHaveLength(order.length);
    expect(urls[2]?.includes("/getRegionalAvailability?api-version=2018-10-15")).toBe(true);
    expect(urls[5]?.includes("/locations/westus/operations/op-1")).toBe(true);
    expect(MCP_SERVER.tools).toHaveLength(MCP_TOOLS.length);
  });

  test("gallery image tools cover list, get, put, patch and delete", async () => {
    const { fetch, urls } = recordingFetch();
    const tools = new Map(createMcpTools(new OrchidClient({ fetch })).map((tool) => [tool.name, tool]));
    const calls: readonly (readonly [string, Record<string, unknown>])[] = [
      ["gallery_images_list", { ...ACCOUNT_PARAMS }],
      ["gallery_images_get", { ...GALLERY_PARAMS }],
      ["gallery_images_create_or_update", { ...GALLERY_PARAMS, body: ACCOUNT_RESOURCE }],
      ["gallery_images_update", { ...GALLERY_PARAMS, body: ACCOUNT_RESOURCE }],
      ["gallery_images_delete", { ...GALLERY_PARAMS }],
    ];
    for (const [name, input] of calls) {
      const tool = tools.get(name);
      if (!tool) {
        throw new Error(`${name} missing`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(urls).toHaveLength(calls.length);
    expect(urls[0]?.includes("/galleryimages?api-version=")).toBe(true);
  });

  test("environment setting and user actions dispatch", async () => {
    const { fetch, urls } = recordingFetch(USER_RESOURCE);
    const tools = new Map(createMcpTools(new OrchidClient({ fetch })).map((tool) => [tool.name, tool]));
    const settingActions = [
      "environment_settings_get",
      "environment_settings_update",
      "environment_settings_delete",
      "environment_settings_claim_any",
      "environment_settings_publish",
      "environment_settings_start",
      "environment_settings_stop",
    ];
    for (const name of settingActions) {
      const tool = tools.get(name);
      if (!tool) {
        throw new Error(`${name} missing`);
      }
      const needsBody = name.endsWith("_update") || name.endsWith("_publish");
      const result = await tool.handler(needsBody ? { ...SETTING_PARAMS, body: {} } : { ...SETTING_PARAMS });
      expect(result.isError).toBeUndefined();
    }
    const userCalls: readonly (readonly [string, Record<string, unknown>])[] = [
      ["users_list", { ...LAB_PARAMS }],
      ["users_get", { ...LAB_USER_PARAMS }],
      ["users_create_or_update", { ...LAB_USER_PARAMS, body: USER_RESOURCE }],
      ["users_update", { ...LAB_USER_PARAMS, body: USER_RESOURCE }],
    ];
    for (const [name, input] of userCalls) {
      const tool = tools.get(name);
      if (!tool) {
        throw new Error(`${name} missing`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(urls).toHaveLength(settingActions.length + userCalls.length);
    expect(urls.some((url) => url.includes(`/users/${encodeURIComponent(USER)}`))).toBe(true);
  });

  test("environment CRUD and lab collection tools dispatch", async () => {
    const { fetch, urls } = recordingFetch(LAB_RESOURCE);
    const tools = new Map(createMcpTools(new OrchidClient({ fetch })).map((tool) => [tool.name, tool]));
    const calls: readonly (readonly [string, Record<string, unknown>])[] = [
      ["labs_list", { ...ACCOUNT_PARAMS }],
      ["environment_settings_list", { ...LAB_PARAMS }],
      ["environments_list", { ...SETTING_PARAMS }],
      ["environments_get", { ...ENV_PARAMS }],
      ["environments_create_or_update", { ...ENV_PARAMS, body: {} }],
      ["environments_update", { ...ENV_PARAMS, body: {} }],
      ["environments_delete", { ...ENV_PARAMS }],
      ["environments_claim", { ...ENV_PARAMS }],
      ["environments_reset_password", { ...ENV_PARAMS, body: { environmentId: "env" } }],
      ["environments_start", { ...ENV_PARAMS }],
      ["environments_stop", { ...ENV_PARAMS }],
      ["labs_register", { ...LAB_PARAMS }],
      ["labs_add_users", { ...LAB_PARAMS, body: { emailAddresses: ["a@example.com"] } }],
      ["labs_get", { ...LAB_PARAMS }],
      ["labs_create_or_update", { ...LAB_PARAMS, body: LAB_RESOURCE }],
      ["labs_update", { ...LAB_PARAMS, body: LAB_RESOURCE }],
      ["labs_delete", { ...LAB_PARAMS }],
      ["environment_settings_create_or_update", { ...SETTING_PARAMS, body: {} }],
    ];
    for (const [name, input] of calls) {
      const tool = tools.get(name);
      if (!tool) {
        throw new Error(`${name} missing`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(urls).toHaveLength(calls.length);
    expect(urls.some((url) => url.includes("/environmentsettings/default/environments/env-1/resetPassword"))).toBe(true);
  });

  test("a failing handler reports the HTTP status and never throws", async () => {
    const fetch: FetchLike = async () => json({ error: { code: "Conflict" } }, 409);
    const tools = new Map(createMcpTools(new OrchidClient({ fetch, maxRetries: 0 })).map((tool) => [tool.name, tool]));
    const tool = tools.get("environments_start");
    if (!tool) {
      throw new Error("environments_start missing");
    }
    const result = await tool.handler({ ...ENV_PARAMS });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("a malformed body is rejected before any request", async () => {
    const { fetch, urls } = recordingFetch();
    const tools = new Map(createMcpTools(new OrchidClient({ fetch })).map((tool) => [tool.name, tool]));
    const tool = tools.get("labs_add_users");
    if (!tool) {
      throw new Error("labs_add_users missing");
    }
    const result = await tool.handler({ ...LAB_PARAMS, body: { emailAddresses: [] } });
    expect(result.isError).toBe(true);
    expect(urls).toHaveLength(0);
  });
});
