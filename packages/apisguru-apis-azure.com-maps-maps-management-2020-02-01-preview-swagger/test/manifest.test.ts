import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { ACCOUNT_PATH, PRIVATE_ATLAS_PATH, RESOURCE_GROUP, SUB_ID } from "./fixtures";

const PROVIDER_PATH = "/providers/Microsoft.Maps";
const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}${PROVIDER_PATH}`;
const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}${PROVIDER_PATH}`;

function materialize(template: string): string {
  return template
    .replace("{subscriptionId}", SUB_ID)
    .replace("{resourceGroupName}", RESOURCE_GROUP)
    .replace("{accountName}", "myMapsAccount")
    .replace("{privateAtlasName}", "myPrivateAtlas");
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path/method pair exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${materialize(entry.path)}`)).toEqual([
      `GET ${PROVIDER_PATH}/operations`,
      `GET ${SUBSCRIPTION_PATH}/accounts`,
      `GET ${RESOURCE_GROUP_PATH}/accounts`,
      `DELETE ${ACCOUNT_PATH}`,
      `GET ${ACCOUNT_PATH}`,
      `PATCH ${ACCOUNT_PATH}`,
      `PUT ${ACCOUNT_PATH}`,
      `POST ${ACCOUNT_PATH}/listKeys`,
      `GET ${ACCOUNT_PATH}/privateAtlases`,
      `DELETE ${PRIVATE_ATLAS_PATH}`,
      `GET ${PRIVATE_ATLAS_PATH}`,
      `PATCH ${PRIVATE_ATLAS_PATH}`,
      `PUT ${PRIVATE_ATLAS_PATH}`,
      `POST ${ACCOUNT_PATH}/regenerateKey`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(14);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});
