/**
 * Compact operation table for the Azure Compute Management API.
 *
 * Each row is `operationId|METHOD|<prefixIndex><pathSuffix>|<flags>`.
 * The long shared route prefixes live once in {@link PREFIXES}; an
 * `operationId` starting with `.` reuses the group prefix of the previous row;
 * and `flags` is a comma separated list of optional query parameters plus `b`
 * (required body) and `o` (optional body).
 */

/** One decoded OpenAPI operation. */
export interface OperationMeta {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly query?: readonly string[];
  readonly body?: "required" | "optional";
}

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/";
const SET = `${RG}virtualMachineScaleSets/{vmScaleSetName}`;
const VM = `${RG}virtualMachines/{vmName}`;

/** Path prefixes shared by the operations of the document. */
const PREFIXES: readonly string[] = [
  SUB,
  RG,
  `${SUB}locations/{location}/publishers/{publisherName}/artifacttypes/`,
  SET,
  VM,
  `${SET}/virtualmachines/{instanceId}`,
  `${VM}/extensions/{vmExtensionName}`,
  `${RG}availabilitySets/{availabilitySetName}`,
  `${RG}images/{imageName}`,
];

const ROWS: readonly string[] = [
  "AvailabilitySets_ListBySubscription|GET|0availabilitySets",
  "Images_List|GET|0images",
  "VirtualMachineImages_ListPublishers|GET|0locations/{location}/publishers",
  "VirtualMachineExtensionImages_ListTypes|GET|2vmextension/types",
  ".ListVersions|GET|2vmextension/types/{type}/versions|$filter,$top,$orderby",
  ".Get|GET|2vmextension/types/{type}/versions/{version}",
  "VirtualMachineImages_ListOffers|GET|2vmimage/offers",
  ".ListSkus|GET|2vmimage/offers/{offer}/skus",
  ".List|GET|2vmimage/offers/{offer}/skus/{skus}/versions|$filter,$top,$orderby",
  ".Get|GET|2vmimage/offers/{offer}/skus/{skus}/versions/{version}",
  "Usage_List|GET|0locations/{location}/usages",
  "VirtualMachineSizes_List|GET|0locations/{location}/vmSizes",
  "VirtualMachineScaleSets_ListAll|GET|0virtualMachineScaleSets",
  "VirtualMachines_ListAll|GET|0virtualMachines",
  "AvailabilitySets_List|GET|1availabilitySets",
  ".CreateOrUpdate|PUT|7|b",
  ".Delete|DELETE|7",
  ".Get|GET|7",
  ".ListAvailableSizes|GET|7/vmSizes",
  "Images_ListByResourceGroup|GET|1images",
  ".CreateOrUpdate|PUT|8|b",
  ".Delete|DELETE|8",
  ".Get|GET|8|$expand",
  "VirtualMachineScaleSets_List|GET|1virtualMachineScaleSets",
  "VirtualMachineScaleSetVMs_List|GET|1virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines|$filter,$select,$expand",
  "VirtualMachineScaleSets_CreateOrUpdate|PUT|3|b",
  ".Delete|DELETE|3",
  ".Get|GET|3",
  ".Deallocate|POST|3/deallocate|o",
  ".DeleteInstances|POST|3/delete|b",
  ".GetInstanceView|GET|3/instanceView",
  ".UpdateInstances|POST|3/manualupgrade|b",
  ".PowerOff|POST|3/poweroff|o",
  ".Reimage|POST|3/reimage",
  ".ReimageAll|POST|3/reimageall",
  ".Restart|POST|3/restart|o",
  ".ListSkus|GET|3/skus",
  ".Start|POST|3/start|o",
  "VirtualMachineScaleSetVMs_Delete|DELETE|5",
  ".Get|GET|5",
  ".Deallocate|POST|5/deallocate",
  ".GetInstanceView|GET|5/instanceView",
  ".PowerOff|POST|5/poweroff",
  ".Reimage|POST|5/reimage",
  ".ReimageAll|POST|5/reimageall",
  ".Restart|POST|5/restart",
  ".Start|POST|5/start",
  "VirtualMachines_List|GET|1virtualMachines",
  ".CreateOrUpdate|PUT|4|b",
  ".Delete|DELETE|4",
  ".Get|GET|4|$expand",
  ".Capture|POST|4/capture|b",
  ".ConvertToManagedDisks|POST|4/convertToManagedDisks",
  ".Deallocate|POST|4/deallocate",
  ".GetExtensions|GET|4/extensions|$expand",
  "VirtualMachineExtensions_Delete|DELETE|6",
  ".Get|GET|6|$expand",
  ".Update|PATCH|6|b",
  ".CreateOrUpdate|PUT|6|b",
  "VirtualMachines_Generalize|POST|4/generalize",
  ".PowerOff|POST|4/powerOff",
  ".Redeploy|POST|4/redeploy",
  ".Restart|POST|4/restart",
  ".Start|POST|4/start",
  ".ListAvailableSizes|GET|4/vmSizes",
];

let previousId = "";

function decode(row: string): OperationMeta {
  const [id = "", method = "GET", tail = "0", flags = ""] = row.split("|");
  const operationId = id.startsWith(".")
    ? `${previousId.slice(0, previousId.lastIndexOf("_") + 1)}${id.slice(1)}`
    : id;
  previousId = operationId;
  const meta: { operationId: string; method: string; path: string; query?: string[]; body?: "required" | "optional" } = {
    operationId,
    method,
    path: `${PREFIXES[Number(tail[0])] ?? ""}${tail.slice(1)}`,
  };
  const query: string[] = [];
  for (const flag of flags.split(",")) {
    if (flag === "b" || flag === "o") {
      meta.body = flag === "b" ? "required" : "optional";
    } else if (flag.length > 0) {
      query.push(flag);
    }
  }
  if (query.length > 0) {
    meta.query = query;
  }
  return meta;
}

/** Every operation of the Compute OpenAPI document. */
export const OPERATIONS: readonly OperationMeta[] = ROWS.map(decode);

/** Lookup of operation metadata by operationId. */
export const OPERATION_INDEX: ReadonlyMap<string, OperationMeta> = new Map(
  OPERATIONS.map((operation) => [operation.operationId, operation])
);

/** Names of the `{placeholders}` contained in a path template. */
export function pathParamNames(template: string): readonly string[] {
  return template
    .split("{")
    .slice(1)
    .map((part) => part.slice(0, part.indexOf("}")));
}

/** Semantic MCP tool name derived from an OpenAPI `operationId`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}
