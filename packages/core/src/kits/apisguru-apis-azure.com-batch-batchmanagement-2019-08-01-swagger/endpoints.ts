/**
 * The operation table of the Azure Batch Management API: one compact row per
 * OpenAPI operation, expanded through a scope-letter prefix map.
 */
import type { EndpointSpec } from "./models";

const RP = "/providers/Microsoft.Batch";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCT = `${RG}${RP}/batchAccounts`;
const ACCOUNT = `${ACCT}/{accountName}`;
const APP = `${ACCOUNT}/applications/{applicationName}`;
const PKG = `${APP}/versions/{versionName}`;
const CERT = `${ACCOUNT}/certificates/{certificateName}`;
const POOL = `${ACCOUNT}/pools/{poolName}`;
const LOC = `${SUB}${RP}/locations/{locationName}`;

/** Scope letter -> ARM path prefix, so each route row repeats no prefix text. */
const SCOPES: Readonly<Record<string, string>> = {
  "@": RP,
  $: SUB,
  l: LOC,
  s: ACCT,
  a: ACCOUNT,
  p: APP,
  v: PKG,
  c: CERT,
  o: POOL,
  g: RG,
};

/**
 * Compact `METHOD scope [suffix] operationId` table. The scope letter is
 * expanded through {@link SCOPES}; a row with three fields addresses the
 * resource itself.
 */
const ROUTE_TABLE = `GET @ /operations Operations_List
GET $ /providers/Microsoft.Batch/batchAccounts BatchAccount_List
POST l /checkNameAvailability Location_CheckNameAvailability
GET l /quotas Location_GetQuotas
GET g /providers/Microsoft.Batch/batchAccounts BatchAccount_ListByResourceGroup
DELETE a BatchAccount_Delete
GET a BatchAccount_Get
PATCH a BatchAccount_Update
PUT a BatchAccount_Create
GET a /applications Application_List
DELETE p Application_Delete
GET p Application_Get
PATCH p Application_Update
PUT p Application_Create
GET p /versions ApplicationPackage_List
DELETE v ApplicationPackage_Delete
GET v ApplicationPackage_Get
PUT v ApplicationPackage_Create
POST v /activate ApplicationPackage_Activate
GET a /certificates Certificate_ListByBatchAccount
DELETE c Certificate_Delete
GET c Certificate_Get
PATCH c Certificate_Update
PUT c Certificate_Create
POST c /cancelDelete Certificate_CancelDeletion
POST a /listKeys BatchAccount_GetKeys
GET a /pools Pool_ListByBatchAccount
DELETE o Pool_Delete
GET o Pool_Get
PATCH o Pool_Update
PUT o Pool_Create
POST o /disableAutoScale Pool_DisableAutoScale
POST o /stopResize Pool_StopResize
POST a /regenerateKeys BatchAccount_RegenerateKey
POST a /syncAutoStorageKeys BatchAccount_SynchronizeAutoStorageKeys`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.split("\n").map((row) => {
  const [method = "", scope = "@", first = "", second = ""] = row.split(" ");
  return {
    method,
    path: (SCOPES[scope] ?? "") + (second ? first : ""),
    operationId: second || first,
  };
});

/** HTTP methods that carry a JSON request body. */
export const BODY_METHODS: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);
