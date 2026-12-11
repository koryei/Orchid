/** Endpoint table, part 2: GUIDs, history, ID4n properties, GS1 import, info, microstorage. */
import type { EndpointRow } from "../client";

export const PART_2: readonly EndpointRow[] = [
  ["POST", "/api/v1/guids", "createGuid", []],
  ["GET", "/api/v1/guids/withoutCollection", "getGuidsWithoutCollection", []],
  ["GET", "/api/v1/guids/{id4n}", "getGuid", ["id4n"]],
  ["PATCH", "/api/v1/guids/{id4n}", "updateGuid", ["id4n"]],
  ["GET", "/api/v1/history/{id4n}", "filteredList", ["id4n"]],
  ["POST", "/api/v1/history/{id4n}", "addItem", ["id4n"]],
  ["GET", "/api/v1/history/{id4n}/{organizationId}", "list", ["id4n", "organizationId"]],
  ["GET", "/api/v1/history/{id4n}/{organizationId}/{sequenceId}", "retrieveItem", ["id4n", "organizationId", "sequenceId"]],
  ["PATCH", "/api/v1/history/{id4n}/{organizationId}/{sequenceId}", "updateItem", ["id4n", "organizationId", "sequenceId"]],
  ["PUT", "/api/v1/history/{id4n}/{organizationId}/{sequenceId}/visibility", "updateItemVisibility", ["id4n", "organizationId", "sequenceId"]],
  ["GET", "/api/v1/id4ns/{id4n}", "getId4n", ["id4n"]],
  ["GET", "/api/v1/id4ns/{id4n}/alias", "getGuidAliases", ["id4n"]],
  ["DELETE", "/api/v1/id4ns/{id4n}/alias/{aliasType}", "removeGuidAlias", ["id4n", "aliasType"]],
  ["POST", "/api/v1/id4ns/{id4n}/alias/{aliasType}", "addGuidAlias", ["id4n", "aliasType"]],
  ["GET", "/api/v1/id4ns/{id4n}/collections", "getCollections", ["id4n"]],
  ["DELETE", "/api/v1/id4ns/{id4n}/properties", "deleteProperties", ["id4n"]],
  ["GET", "/api/v1/id4ns/{id4n}/properties", "getProperties", ["id4n"]],
  ["PATCH", "/api/v1/id4ns/{id4n}/properties", "patchProperties", ["id4n"]],
  ["POST", "/api/v1/import/gs1", "importGS1Codes", []],
  ["GET", "/api/v1/info", "applicationInfo", []],
  ["GET", "/api/v1/microstorage/{id4n}/{organization}", "readFromMicrostorage", ["id4n", "organization"]],
  ["PUT", "/api/v1/microstorage/{id4n}/{organization}", "writeToMicrostorage", ["id4n", "organization"]],
  ["GET", "/api/v1/multiple/id4ns/properties", "getMultipleProperties", []],
];
