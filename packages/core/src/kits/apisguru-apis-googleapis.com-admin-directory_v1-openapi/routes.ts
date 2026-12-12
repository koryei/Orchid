/**
 * Machine-readable endpoint manifest for the Google Admin SDK Directory API v1.
 *
 * Each resource prefix and operation group is written once; the manifest is
 * expanded from that compact table instead of one entry per operation, so the
 * table stays short and the operation ids stay consistent.
 */
import type { SdkEndpoint } from "./client";

/** `[method, suffix, verb]` triples grouped under one path prefix and operation group. */
type RG = readonly [
  prefix: string,
  group: string,
  ops: ReadonlyArray<readonly [m: string, s: string, v: string]>,
];

const V1 = "/admin/directory/v1";

/** Compact route table: each resource prefix and operation group is written once. */
const ROUTES: readonly RG[] = [
  [
    "/customer/{customerId}/devices/chromeos",
    "chromeosdevices",
    [
      ["GET", "", "list"],
      ["POST", "/moveDevicesToOu", "moveDevicesToOu"],
      ["GET", "/{deviceId}", "get"],
      ["PATCH", "/{deviceId}", "patch"],
      ["PUT", "/{deviceId}", "update"],
      ["GET", "/{deviceId}/commands/{commandId}", "commands.get"],
      ["POST", "/{deviceId}:issueCommand", "issueCommand"],
      ["POST", "/{resourceId}/action", "action"],
      ["POST", ":batchChangeStatus", "batchChangeStatus"],
    ],
  ],
  [
    "/customer/{customerId}/devices/mobile",
    "mobiledevices",
    [
      ["GET", "", "list"],
      ["DELETE", "/{resourceId}", "delete"],
      ["GET", "/{resourceId}", "get"],
      ["POST", "/{resourceId}/action", "action"],
    ],
  ],
  [
    "/customer/{customerId}/orgunits",
    "orgunits",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{orgUnitPath}", "delete"],
      ["GET", "/{orgUnitPath}", "get"],
      ["PATCH", "/{orgUnitPath}", "patch"],
      ["PUT", "/{orgUnitPath}", "update"],
    ],
  ],
  [
    "/customer/{customerId}/schemas",
    "schemas",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{schemaKey}", "delete"],
      ["GET", "/{schemaKey}", "get"],
      ["PATCH", "/{schemaKey}", "patch"],
      ["PUT", "/{schemaKey}", "update"],
    ],
  ],
  [
    "/customer/{customer}/domainaliases",
    "domainAliases",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{domainAliasName}", "delete"],
      ["GET", "/{domainAliasName}", "get"],
    ],
  ],
  [
    "/customer/{customer}/domains",
    "domains",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{domainName}", "delete"],
      ["GET", "/{domainName}", "get"],
    ],
  ],
  [
    "/customer/{customer}/resources/buildings",
    "buildings",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{buildingId}", "delete"],
      ["GET", "/{buildingId}", "get"],
      ["PATCH", "/{buildingId}", "patch"],
      ["PUT", "/{buildingId}", "update"],
    ],
  ],
  [
    "/customer/{customer}/resources/calendars",
    "calendars",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{calendarResourceId}", "delete"],
      ["GET", "/{calendarResourceId}", "get"],
      ["PATCH", "/{calendarResourceId}", "patch"],
      ["PUT", "/{calendarResourceId}", "update"],
    ],
  ],
  [
    "/customer/{customer}/resources/features",
    "features",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{featureKey}", "delete"],
      ["GET", "/{featureKey}", "get"],
      ["PATCH", "/{featureKey}", "patch"],
      ["PUT", "/{featureKey}", "update"],
      ["POST", "/{oldName}/rename", "rename"],
    ],
  ],
  [
    "/customer/{customer}/roleassignments",
    "roleAssignments",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{roleAssignmentId}", "delete"],
      ["GET", "/{roleAssignmentId}", "get"],
    ],
  ],
  [
    "/customer/{customer}/roles",
    "roles",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["GET", "/ALL/privileges", "privileges"],
      ["DELETE", "/{roleId}", "delete"],
      ["GET", "/{roleId}", "get"],
      ["PATCH", "/{roleId}", "patch"],
      ["PUT", "/{roleId}", "update"],
    ],
  ],
  [
    "/customers/{customerKey}",
    "customers",
    [
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  [
    "/groups",
    "groups",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
    ],
  ],
  [
    "/groups/{groupKey}",
    "groups",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  [
    "/groups/{groupKey}/aliases",
    "groupAliases",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{alias}", "delete"],
    ],
  ],
  ["/groups/{groupKey}/hasMember/{memberKey}", "members", [["GET", "", "hasMember"]]],
  [
    "/groups/{groupKey}/members",
    "members",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{memberKey}", "delete"],
      ["GET", "/{memberKey}", "get"],
      ["PATCH", "/{memberKey}", "patch"],
      ["PUT", "/{memberKey}", "update"],
    ],
  ],
  [
    "/users",
    "users",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
    ],
  ],
  ["/users/watch", "users", [["POST", "", "watch"]]],
  [
    "/users/{userKey}",
    "users",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  [
    "/users/{userKey}/aliases",
    "userAliases",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{alias}", "delete"],
    ],
  ],
  ["/users/{userKey}/aliases/watch", "userAliases", [["POST", "", "watch"]]],
  ["/users/{userKey}/asps", "asps", [["GET", "", "list"]]],
  [
    "/users/{userKey}/asps/{codeId}",
    "asps",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
    ],
  ],
  ["/users/{userKey}/makeAdmin", "users", [["POST", "", "makeAdmin"]]],
  [
    "/users/{userKey}/photos/thumbnail",
    "photos",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  ["/users/{userKey}/signOut", "users", [["POST", "", "signOut"]]],
  ["/users/{userKey}/tokens", "tokens", [["GET", "", "list"]]],
  [
    "/users/{userKey}/tokens/{clientId}",
    "tokens",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
    ],
  ],
  ["/users/{userKey}/twoStepVerification/turnOff", "twoStepVerification", [["POST", "", "turnOff"]]],
  ["/users/{userKey}/undelete", "users", [["POST", "", "undelete"]]],
  ["/users/{userKey}/verificationCodes", "verificationCodes", [["GET", "", "list"]]],
  ["/users/{userKey}/verificationCodes/generate", "verificationCodes", [["POST", "", "generate"]]],
  ["/users/{userKey}/verificationCodes/invalidate", "verificationCodes", [["POST", "", "invalidate"]]],
  [
    "/{name}",
    "printServers",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
    ],
  ],
  [
    "/{parent}/chrome/printServers",
    "printServers",
    [
      ["GET", "", "list"],
      ["POST", "", "create"],
      ["POST", ":batchCreatePrintServers", "batchCreate"],
      ["POST", ":batchDeletePrintServers", "batchDelete"],
    ],
  ],
  [
    "/{parent}/chrome/printers",
    "printers",
    [
      ["GET", "", "list"],
      ["POST", "", "create"],
      ["POST", ":batchCreatePrinters", "batchCreate"],
      ["POST", ":batchDeletePrinters", "batchDelete"],
      ["GET", ":listPrinterModels", "listPrinterModels"],
    ],
  ],
];

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  ...ROUTES.flatMap(([prefix, group, ops]) =>
    ops.map(([method, suffix, verb]) => ({
      method,
      path: V1 + prefix + suffix,
      operationId: `${group}.${verb}`,
    }))
  ),
  { method: "POST", path: "/admin/directory_v1/channels/stop", operationId: "channels.stop" },
];
