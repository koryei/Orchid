import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const IDENTITY = `${SERVICE}/identity`;
const USERS = `${SERVICE}/users`;
const USER = `${USERS}/{uid}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${IDENTITY}`,
      `GET ${USERS}`,
      `DELETE ${USER}`,
      `GET ${USER}`,
      `HEAD ${USER}`,
      `PATCH ${USER}`,
      `PUT ${USER}`,
      `POST ${USER}/generateSsoUrl`,
      `GET ${USER}/groups`,
      `GET ${USER}/identities`,
      `GET ${USER}/subscriptions`,
      `POST ${USER}/token`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "User_GetIdentity",
      "User_ListByService",
      "User_Delete",
      "User_Get",
      "User_GetEntityTag",
      "User_Update",
      "User_CreateOrUpdate",
      "User_GenerateSsoUrl",
      "UserGroup_List",
      "UserIdentities_List",
      "UserSubscription_List",
      "User_GetSharedAccessToken",
    ]);
  });

  test("MCP tools mirror the SDK manifest one-to-one", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId).sort()
    );
  });
});
