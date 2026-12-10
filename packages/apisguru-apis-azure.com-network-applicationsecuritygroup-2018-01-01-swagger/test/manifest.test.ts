import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";

describe("SDK endpoint manifest", () => {
  const SUB = "/subscriptions/{subscriptionId}";
  const GROUP_LIST = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups`;
  const GROUP = `${GROUP_LIST}/{applicationSecurityGroupName}`;

  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SUB}/providers/Microsoft.Network/applicationSecurityGroups`,
      `GET ${GROUP_LIST}`,
      `DELETE ${GROUP}`,
      `GET ${GROUP}`,
      `PUT ${GROUP}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "ApplicationSecurityGroups_ListAll",
      "ApplicationSecurityGroups_List",
      "ApplicationSecurityGroups_Delete",
      "ApplicationSecurityGroups_Get",
      "ApplicationSecurityGroups_CreateOrUpdate",
    ]);
  });
});
