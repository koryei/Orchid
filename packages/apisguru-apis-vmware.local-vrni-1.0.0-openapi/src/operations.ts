/**
 * Operation table for the vRealize Network Insight API (1.0.0).
 *
 * One entry per `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-vmware.local-vrni-1.0.0-openapi.json`, in document
 * order. This module is deliberately dependency-free: the SDK manifest
 * (`SDK_ENDPOINTS`) and the MCP tool list (`MCP_TOOLS`) are both derived from it.
 */

/** Primitive JSON type of a parameter. */
export type ParamType = "string" | "number" | "integer";

/** A path, query or header parameter declared by an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly kind: "path" | "query" | "header";
  readonly type: ParamType;
  readonly required: boolean;
  readonly description: string;
}

/** A single OpenAPI operation. */
export interface OperationSpec {
  readonly operationId: string;
  readonly method: "GET" | "POST" | "PUT" | "DELETE";
  readonly path: string;
  readonly tag: string;
  readonly summary: string;
  readonly params: readonly ParamSpec[];
  readonly hasBody: boolean;
}

const idParam = (description: string): ParamSpec => ({
  name: "id",
  kind: "path",
  type: "string",
  required: true,
  description,
});

const tierIdParam: ParamSpec = {
  name: "tier-id",
  kind: "path",
  type: "string",
  required: true,
  description: "Tier identifier",
};

const sizeParam: ParamSpec = {
  name: "size",
  kind: "query",
  type: "number",
  required: false,
  description: "Page size of results",
};

const cursorParam: ParamSpec = {
  name: "cursor",
  kind: "query",
  type: "string",
  required: false,
  description: "Cursor from the previous response",
};

const startTimeParam: ParamSpec = {
  name: "start_time",
  kind: "query",
  type: "number",
  required: false,
  description: "Start time for the query in epoch seconds",
};

const endTimeParam: ParamSpec = {
  name: "end_time",
  kind: "query",
  type: "number",
  required: false,
  description: "End time for the query in epoch seconds",
};

const timeParam: ParamSpec = {
  name: "time",
  kind: "query",
  type: "integer",
  required: false,
  description: "Time in epoch seconds",
};

/** Paging parameters shared by every `entities/*` list operation. */
const paged: readonly ParamSpec[] = [sizeParam, cursorParam, startTimeParam, endTimeParam];

/** Detail parameters shared by every `entities/*` show operation. */
const detail: readonly ParamSpec[] = [idParam("Entity id"), timeParam];

const entity = (
  operationId: string,
  method: OperationSpec["method"],
  path: string,
  summary: string,
  params: readonly ParamSpec[] = [],
  hasBody = false
): OperationSpec => ({ operationId, method, path, tag: "Entities", summary, params, hasBody });

const dataSource = (
  operationId: string,
  method: OperationSpec["method"],
  path: string,
  summary: string,
  hasBody = false
): OperationSpec => ({
  operationId,
  method,
  path,
  tag: "Data Sources",
  summary,
  params: [idParam("Data source entity id")],
  hasBody,
});

const collection = (
  operationId: string,
  method: OperationSpec["method"],
  path: string,
  summary: string,
  hasBody = false
): OperationSpec => ({ operationId, method, path, tag: "Data Sources", summary, params: [], hasBody });

/**
 * Every operation of the API document, in specification order.
 */
export const OPERATIONS: readonly OperationSpec[] = [
  {
    operationId: "delete",
    method: "DELETE",
    path: "/auth/token",
    tag: "Authentication",
    summary: "Delete an auth token.",
    params: [],
    hasBody: false,
  },
  {
    operationId: "create",
    method: "POST",
    path: "/auth/token",
    tag: "Authentication",
    summary: "Create an auth token",
    params: [],
    hasBody: true,
  },

  collection("listAristaSwitches", "GET", "/data-sources/arista-switches", "List arista switch data sources"),
  collection("addAristaSwitch", "POST", "/data-sources/arista-switches", "Create an arista switch data source", true),
  dataSource("deleteAristaSwitch", "DELETE", "/data-sources/arista-switches/{id}", "Delete an arista switch data source"),
  dataSource("getAristaSwitch", "GET", "/data-sources/arista-switches/{id}", "Show arista switch data source details"),
  dataSource("updateAristaSwitch", "PUT", "/data-sources/arista-switches/{id}", "Update an arista switch data source", true),
  dataSource("disableAristaSwitch", "POST", "/data-sources/arista-switches/{id}/disable", "Disable an arista switch data source"),
  dataSource("enableAristaSwitch", "POST", "/data-sources/arista-switches/{id}/enable", "Enable an arista switch data source"),
  dataSource("getAristaSwitchSnmpConfig", "GET", "/data-sources/arista-switches/{id}/snmp-config", "Show snmp config for arista switch data source"),
  dataSource("updateAristaSwitchSnmpConfig", "PUT", "/data-sources/arista-switches/{id}/snmp-config", "Update snmp config for arista switch data source", true),

  collection("listBrocadeSwitches", "GET", "/data-sources/brocade-switches", "List brocade switch data sources"),
  collection("addBrocadeSwitch", "POST", "/data-sources/brocade-switches", "Create a brocade switch data source", true),
  dataSource("deleteBrocadeSwitch", "DELETE", "/data-sources/brocade-switches/{id}", "Delete a brocade switch data source"),
  dataSource("getBrocadeSwitch", "GET", "/data-sources/brocade-switches/{id}", "Show brocade switch data source details"),
  dataSource("updateBrocadeSwitch", "PUT", "/data-sources/brocade-switches/{id}", "Update a brocade switch data source", true),
  dataSource("disableBrocadeSwitch", "POST", "/data-sources/brocade-switches/{id}/disable", "Disable a brocade switch data source"),
  dataSource("enableBrocadeSwitch", "POST", "/data-sources/brocade-switches/{id}/enable", "Enable a brocade switch data source"),
  dataSource("getBrocadeSwitchSnmpConfig", "GET", "/data-sources/brocade-switches/{id}/snmp-config", "Show snmp config for brocade switch data source"),
  dataSource("updateBrocadeSwitchSnmpConfig", "PUT", "/data-sources/brocade-switches/{id}/snmp-config", "Update snmp config for brocade switch data source", true),

  collection("listCheckpointFirewalls", "GET", "/data-sources/checkpoint-firewalls", "List checkpoint firewall data sources"),
  collection("addCheckpointFirewall", "POST", "/data-sources/checkpoint-firewalls", "Create a checkpoint firewall", true),
  dataSource("deleteCheckpointFirewall", "DELETE", "/data-sources/checkpoint-firewalls/{id}", "Delete a checkpoint firewall data source"),
  dataSource("getCheckpointFirewall", "GET", "/data-sources/checkpoint-firewalls/{id}", "Show checkpoint firewall data source details"),
  dataSource("updateCheckpointFirewall", "PUT", "/data-sources/checkpoint-firewalls/{id}", "Update a checkpoint firewall data source", true),
  dataSource("disableCheckpointFirewall", "POST", "/data-sources/checkpoint-firewalls/{id}/disable", "Disable a checkpoint firewall data source"),
  dataSource("enableCheckpointFirewall", "POST", "/data-sources/checkpoint-firewalls/{id}/enable", "Enable a checkpoint firewall data source"),

  collection("listCiscoSwitches", "GET", "/data-sources/cisco-switches", "List cisco switch data sources"),
  collection("addCiscoSwitch", "POST", "/data-sources/cisco-switches", "Create a cisco switch data source", true),
  dataSource("deleteCiscoSwitch", "DELETE", "/data-sources/cisco-switches/{id}", "Delete a cisco switch data source"),
  dataSource("getCiscoSwitch", "GET", "/data-sources/cisco-switches/{id}", "Show cisco switch data source details"),
  dataSource("updateCiscoSwitch", "PUT", "/data-sources/cisco-switches/{id}", "Update a cisco switch data source", true),
  dataSource("disableCiscoSwitch", "POST", "/data-sources/cisco-switches/{id}/disable", "Disable a cisco switch data source"),
  dataSource("enableCiscoSwitch", "POST", "/data-sources/cisco-switches/{id}/enable", "Enable a cisco switch data source"),
  dataSource("getCiscoSwitchSnmpConfig", "GET", "/data-sources/cisco-switches/{id}/snmp-config", "Show snmp config for cisco switch data source"),
  dataSource("updateCiscoSwitchSnmpConfig", "PUT", "/data-sources/cisco-switches/{id}/snmp-config", "Update snmp config for cisco switch data source", true),

  collection("listDellSwitches", "GET", "/data-sources/dell-switches", "List dell switch data sources"),
  collection("addDellSwitch", "POST", "/data-sources/dell-switches", "Create a dell switch data source", true),
  dataSource("deleteDellSwitch", "DELETE", "/data-sources/dell-switches/{id}", "Delete a dell switch data source"),
  dataSource("getDellSwitch", "GET", "/data-sources/dell-switches/{id}", "Show dell switch data source details"),
  dataSource("updateDellSwitch", "PUT", "/data-sources/dell-switches/{id}", "Update a dell switch data source", true),
  dataSource("disableDellSwitch", "POST", "/data-sources/dell-switches/{id}/disable", "Disable a dell switch data source"),
  dataSource("enableDellSwitch", "POST", "/data-sources/dell-switches/{id}/enable", "Enable a dell switch data source"),
  dataSource("getDellSwitchSnmpConfig", "GET", "/data-sources/dell-switches/{id}/snmp-config", "Show snmp config for dell switch data source"),
  dataSource("updateDellSwitchSnmpConfig", "PUT", "/data-sources/dell-switches/{id}/snmp-config", "Update snmp config for dell switch data source", true),

  collection("listHpovManagers", "GET", "/data-sources/hpov-managers", "List hp oneview manager data sources"),
  collection("addHpovManager", "POST", "/data-sources/hpov-managers", "Create a hp oneview manager data source", true),
  dataSource("deleteHpovManager", "DELETE", "/data-sources/hpov-managers/{id}", "Delete a hp oneview data source"),
  dataSource("getHpovManager", "GET", "/data-sources/hpov-managers/{id}", "Show hp oneview data source details"),
  dataSource("updateHpovManager", "PUT", "/data-sources/hpov-managers/{id}", "Update a hp oneview data source", true),
  dataSource("disableHpovManager", "POST", "/data-sources/hpov-managers/{id}/disable", "Disable a hp oneview data source"),
  dataSource("enableHpovManager", "POST", "/data-sources/hpov-managers/{id}/enable", "Enable a hp oneview data source"),

  collection("listHpvcManagers", "GET", "/data-sources/hpvc-managers", "List hpvc manager data sources"),
  collection("addHpvcManager", "POST", "/data-sources/hpvc-managers", "Create a hpvc manager data source", true),
  dataSource("deleteHpvcManager", "DELETE", "/data-sources/hpvc-managers/{id}", "Delete a hpvc manager data source"),
  dataSource("getHpvcManager", "GET", "/data-sources/hpvc-managers/{id}", "Show hpvc data source details"),
  dataSource("updateHpvcManager", "PUT", "/data-sources/hpvc-managers/{id}", "Update a hpvc manager data source", true),
  dataSource("disableHpvcManager", "POST", "/data-sources/hpvc-managers/{id}/disable", "Disable a hpvc manager data source"),
  dataSource("enableHpvcManager", "POST", "/data-sources/hpvc-managers/{id}/enable", "Enable a hpvc manager data source"),

  collection("listJuniperSwitches", "GET", "/data-sources/juniper-switches", "List juniper switch data sources"),
  collection("addJuniperSwitch", "POST", "/data-sources/juniper-switches", "Add a juniper switch as data source", true),
  dataSource("deleteJuniperSwitch", "DELETE", "/data-sources/juniper-switches/{id}", "Delete a juniper switch data source"),
  dataSource("getJuniperSwitch", "GET", "/data-sources/juniper-switches/{id}", "Show juniper switch data source details"),
  dataSource("updateJuniperSwitch", "PUT", "/data-sources/juniper-switches/{id}", "Update a juniper switch data source", true),
  dataSource("disableJuniperSwitch", "POST", "/data-sources/juniper-switches/{id}/disable", "Disable a juniper switch data source"),
  dataSource("enableJuniperSwitch", "POST", "/data-sources/juniper-switches/{id}/enable", "Enable a juniper switch data source"),
  dataSource("getJuniperSwitchSnmpConfig", "GET", "/data-sources/juniper-switches/{id}/snmp-config", "Show snmp config for juniper switch data source"),
  dataSource("updateJuniperSwitchSnmpConfig", "PUT", "/data-sources/juniper-switches/{id}/snmp-config", "Update snmp config for juniper switch data source", true),

  collection("listNsxvManagers", "GET", "/data-sources/nsxv-managers", "List nsx-v manager data sources"),
  collection("addNsxvManagerDatasource", "POST", "/data-sources/nsxv-managers", "Create a nsx-v manager data source", true),
  dataSource("deleteNsxvManager", "DELETE", "/data-sources/nsxv-managers/{id}", "Delete a nsx-v manager data source"),
  dataSource("getNsxvManager", "GET", "/data-sources/nsxv-managers/{id}", "Show nsx-v manager data source details"),
  dataSource("updateNsxvManager", "PUT", "/data-sources/nsxv-managers/{id}", "Update a nsx-v manager data source", true),
  dataSource("getNsxvControllerCluster", "GET", "/data-sources/nsxv-managers/{id}/controller-cluster", "Show nsx controller-cluster details"),
  dataSource("updateNsxvControllerCluster", "PUT", "/data-sources/nsxv-managers/{id}/controller-cluster", "Update nsx controller-cluster details", true),
  dataSource("disableNsxvManager", "POST", "/data-sources/nsxv-managers/{id}/disable", "Disable a nsx-v manager data source"),
  dataSource("enableNsxvManager", "POST", "/data-sources/nsxv-managers/{id}/enable", "Enable a nsx-v manager data source"),

  collection("listPanoramaFirewalls", "GET", "/data-sources/panorama-firewalls", "List panorama firewall data sources"),
  collection("addPanoramaFirewall", "POST", "/data-sources/panorama-firewalls", "Create panorama firewall data source", true),
  dataSource("deletePanoramaFirewall", "DELETE", "/data-sources/panorama-firewalls/{id}", "Delete a panorama firewall data source"),
  dataSource("getPanoramaFirewall", "GET", "/data-sources/panorama-firewalls/{id}", "Show panorama firewall data source details"),
  dataSource("updatePanoramaFirewall", "PUT", "/data-sources/panorama-firewalls/{id}", "Update a panorama firewall data source", true),
  dataSource("disablePanoramaFirewall", "POST", "/data-sources/panorama-firewalls/{id}/disable", "Disable a panorama firewall data source"),
  dataSource("enablePanoramaFirewall", "POST", "/data-sources/panorama-firewalls/{id}/enable", "Enable a panorama firewall data source"),

  collection("listUcsManagers", "GET", "/data-sources/ucs-managers", "List ucs manager data sources"),
  collection("addUcsManager", "POST", "/data-sources/ucs-managers", "Create an ucs manager data source", true),
  dataSource("deleteUcsManager", "DELETE", "/data-sources/ucs-managers/{id}", "Delete an ucs manager data source"),
  dataSource("getUcsManager", "GET", "/data-sources/ucs-managers/{id}", "Show ucs manager data source details"),
  dataSource("updateUcsManager", "PUT", "/data-sources/ucs-managers/{id}", "Update an ucs manager data source", true),
  dataSource("disableUcsManager", "POST", "/data-sources/ucs-managers/{id}/disable", "Disable an ucs manager data source"),
  dataSource("enableUcsManager", "POST", "/data-sources/ucs-managers/{id}/enable", "Enable an ucs manager data source"),
  dataSource("getUcsSnmpConfig", "GET", "/data-sources/ucs-managers/{id}/snmp-config", "Show snmp config for ucs fabric interconnects"),
  dataSource("updateUcsSnmpConfig", "PUT", "/data-sources/ucs-managers/{id}/snmp-config", "Update snmp config for ucs fabric interconnects", true),

  collection("listVcenters", "GET", "/data-sources/vcenters", "List vCenter data sources"),
  collection("addVcenterDatasource", "POST", "/data-sources/vcenters", "Create a vCenter data source", true),
  dataSource("deleteVcenter", "DELETE", "/data-sources/vcenters/{id}", "Delete a vCenter data source"),
  dataSource("getVcenter", "GET", "/data-sources/vcenters/{id}", "Show vCenter data source details"),
  dataSource("updateVcenter", "PUT", "/data-sources/vcenters/{id}", "Update a vCenter data source.", true),
  dataSource("disableVcenter", "POST", "/data-sources/vcenters/{id}/disable", "Disable a vCenter data source"),
  dataSource("enableVcenter", "POST", "/data-sources/vcenters/{id}/enable", "Enable a vCenter data source"),

  entity("listClusters", "GET", "/entities/clusters", "List clusters", paged),
  entity("getCluster", "GET", "/entities/clusters/{id}", "Show cluster details", detail),
  entity("listDatastores", "GET", "/entities/datastores", "List datastores", paged),
  entity("getDatastore", "GET", "/entities/datastores/{id}", "Show datastore details", detail),
  entity("listDistributedVirtualPortgroups", "GET", "/entities/distributed-virtual-portgroups", "List distributed virtual portgroups", paged),
  entity("getDistributedVirtualPortgroup", "GET", "/entities/distributed-virtual-portgroups/{id}", "Show distributed virtual portgroup details", detail),
  entity("listDistributedVirtualSwitches", "GET", "/entities/distributed-virtual-switches", "List distributed virtual switches", paged),
  entity("getDistributedVirtualSwitch", "GET", "/entities/distributed-virtual-switches/{id}", "Show distributed virtual switch details", detail),
  entity("listFirewallRules", "GET", "/entities/firewall-rules", "List firewall rules", paged),
  entity("getFirewallRule", "GET", "/entities/firewall-rules/{id}", "Show firewall rule details", detail),
  entity("listFirewalls", "GET", "/entities/firewalls", "List firewalls", paged),
  entity("getFirewall", "GET", "/entities/firewalls/{id}", "Show firewall details", detail),
  entity("getFlows", "GET", "/entities/flows", "List flows", paged),
  entity("getFlow", "GET", "/entities/flows/{id}", "Show flow details", detail),
  entity("listFolders", "GET", "/entities/folders", "List folders", paged),
  entity("getFolder", "GET", "/entities/folders/{id}", "Show folder details", detail),
  entity("listHosts", "GET", "/entities/hosts", "List hosts", paged),
  entity("getHost", "GET", "/entities/hosts/{id}", "Show host details", detail),
  entity("listIPSets", "GET", "/entities/ip-sets", "List ip sets", paged),
  entity("getIPSet", "GET", "/entities/ip-sets/{id}", "Show ip set details", detail),
  entity("listLayer2Networks", "GET", "/entities/layer2-networks", "List layer2 networks", paged),
  entity("getLayer2Network", "GET", "/entities/layer2-networks/{id}", "Show layer2 network details", detail),
  entity("getNames", "POST", "/entities/names", "Get names for entities", [], true),
  entity("getName", "GET", "/entities/names/{id}", "Get name of an entity", detail),
  entity("listNSXManagers", "GET", "/entities/nsx-managers", "List nsx managers", paged),
  entity("getNSXManager", "GET", "/entities/nsx-managers/{id}", "Show nsx manager details", detail),
  entity("listProblemEvents", "GET", "/entities/problems", "List problems", paged),
  entity("getProblemEvent", "GET", "/entities/problems/{id}", "Show problem details", detail),
  entity("listSecurityGroups", "GET", "/entities/security-groups", "List security groups", paged),
  entity("getSecurityGroup", "GET", "/entities/security-groups/{id}", "Show security group details", detail),
  entity("listSecurityTags", "GET", "/entities/security-tags", "List security tags", paged),
  entity("getSecurityTag", "GET", "/entities/security-tags/{id}", "Show security tag details", detail),
  entity("listServiceGroups", "GET", "/entities/service-groups", "List service groups", paged),
  entity("getServiceGroup", "GET", "/entities/service-groups/{id}", "Show service group details", detail),
  entity("listServices", "GET", "/entities/services", "List services", paged),
  entity("getService", "GET", "/entities/services/{id}", "Show service details", detail),
  entity("listDatacenters", "GET", "/entities/vc-datacenters", "List vCenter datacenters", paged),
  entity("getDatacenter", "GET", "/entities/vc-datacenters/{id}", "Show vCenter datacenter details", detail),
  entity("listVcenterManagers", "GET", "/entities/vcenter-managers", "List vCenter managers", paged),
  entity("getVcenterManager", "GET", "/entities/vcenter-managers/{id}", "Show vCenter manager details", detail),
  entity("listVmknics", "GET", "/entities/vmknics", "List vmknics", paged),
  entity("getVmknic", "GET", "/entities/vmknics/{id}", "Show vmknic details", detail),
  entity("listVms", "GET", "/entities/vms", "List vms", paged),
  entity("getVm", "GET", "/entities/vms/{id}", "Show vm details", detail),
  entity("listVnics", "GET", "/entities/vnics", "List vnics", paged),
  entity("getVnic", "GET", "/entities/vnics/{id}", "Show vnic details", detail),

  { operationId: "listApplications", method: "GET", path: "/groups/applications", tag: "Applications", summary: "List applications", params: paged, hasBody: false },
  { operationId: "addApplication", method: "POST", path: "/groups/applications", tag: "Applications", summary: "Create an application", params: [], hasBody: true },
  { operationId: "deleteApplication", method: "DELETE", path: "/groups/applications/{id}", tag: "Applications", summary: "Delete an application", params: [idParam("Application entity id")], hasBody: false },
  { operationId: "getApplication", method: "GET", path: "/groups/applications/{id}", tag: "Applications", summary: "Show application details", params: [idParam("Application entity id")], hasBody: false },
  { operationId: "listApplicationTiers", method: "GET", path: "/groups/applications/{id}/tiers", tag: "Applications", summary: "List tiers of an application", params: [idParam("Application entity id")], hasBody: false },
  { operationId: "addTier", method: "POST", path: "/groups/applications/{id}/tiers", tag: "Applications", summary: "Create tier in application", params: [idParam("Application entity id")], hasBody: true },
  { operationId: "deleteTier", method: "DELETE", path: "/groups/applications/{id}/tiers/{tier-id}", tag: "Applications", summary: "Delete tier", params: [idParam("Application entity id"), tierIdParam], hasBody: false },
  { operationId: "getApplicationTier", method: "GET", path: "/groups/applications/{id}/tiers/{tier-id}", tag: "Applications", summary: "Show tier details", params: [idParam("Application entity id"), tierIdParam], hasBody: false },
  { operationId: "getTier", method: "GET", path: "/groups/tiers/{tier-id}", tag: "Applications", summary: "Show tier details", params: [tierIdParam], hasBody: false },

  { operationId: "getVersion", method: "GET", path: "/info/version", tag: "Info", summary: "Show version info", params: [], hasBody: false },

  { operationId: "listNodes", method: "GET", path: "/infra/nodes", tag: "Infrastructure", summary: "List nodes", params: [], hasBody: false },
  { operationId: "getNode", method: "GET", path: "/infra/nodes/{id}", tag: "Infrastructure", summary: "Show node details", params: [idParam("Node entity id")], hasBody: false },

  { operationId: "listRecommendedRules", method: "POST", path: "/micro-seg/recommended-rules", tag: "Microsegmentation", summary: "Get logical recommended rules", params: [], hasBody: true },
  { operationId: "exportNsxRecommendedRules", method: "POST", path: "/micro-seg/recommended-rules/nsx", tag: "Microsegmentation", summary: "Export recommended rules for NSX-V", params: [], hasBody: true },

  { operationId: "searchEntities", method: "POST", path: "/search", tag: "Search", summary: "Search entities", params: [], hasBody: true },
];

/** Operations keyed by `operationId`. */
export const OPERATIONS_BY_ID: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((op) => [op.operationId, op])
);
