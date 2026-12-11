import { LABS_GROUP, type EndpointRow } from "./base";

/** Policy sets, policies, schedules and virtual machines. */
export const PART_TWO: readonly EndpointRow[] = [
  ["POST", `${LABS_GROUP}/{labName}/policysets/{name}/evaluatePolicies`, "PolicySet_EvaluatePolicies"],
  ["GET", `${LABS_GROUP}/{labName}/policysets/{policySetName}/policies`, "Policy_List"],
  ["DELETE", `${LABS_GROUP}/{labName}/policysets/{policySetName}/policies/{name}`, "Policy_DeleteResource"],
  ["GET", `${LABS_GROUP}/{labName}/policysets/{policySetName}/policies/{name}`, "Policy_GetResource"],
  ["PATCH", `${LABS_GROUP}/{labName}/policysets/{policySetName}/policies/{name}`, "Policy_PatchResource"],
  [
    "PUT",
    `${LABS_GROUP}/{labName}/policysets/{policySetName}/policies/{name}`,
    "Policy_CreateOrUpdateResource",
  ],
  ["GET", `${LABS_GROUP}/{labName}/schedules`, "Schedule_List"],
  ["DELETE", `${LABS_GROUP}/{labName}/schedules/{name}`, "Schedule_DeleteResource"],
  ["GET", `${LABS_GROUP}/{labName}/schedules/{name}`, "Schedule_GetResource"],
  ["PATCH", `${LABS_GROUP}/{labName}/schedules/{name}`, "Schedule_PatchResource"],
  ["PUT", `${LABS_GROUP}/{labName}/schedules/{name}`, "Schedule_CreateOrUpdateResource"],
  ["POST", `${LABS_GROUP}/{labName}/schedules/{name}/execute`, "Schedule_Execute"],
  ["GET", `${LABS_GROUP}/{labName}/virtualmachines`, "VirtualMachine_List"],
  ["DELETE", `${LABS_GROUP}/{labName}/virtualmachines/{name}`, "VirtualMachine_DeleteResource"],
  ["GET", `${LABS_GROUP}/{labName}/virtualmachines/{name}`, "VirtualMachine_GetResource"],
  ["PATCH", `${LABS_GROUP}/{labName}/virtualmachines/{name}`, "VirtualMachine_PatchResource"],
  ["PUT", `${LABS_GROUP}/{labName}/virtualmachines/{name}`, "VirtualMachine_CreateOrUpdateResource"],
  ["POST", `${LABS_GROUP}/{labName}/virtualmachines/{name}/applyArtifacts`, "VirtualMachine_ApplyArtifacts"],
  ["POST", `${LABS_GROUP}/{labName}/virtualmachines/{name}/start`, "VirtualMachine_Start"],
  ["POST", `${LABS_GROUP}/{labName}/virtualmachines/{name}/stop`, "VirtualMachine_Stop"],
];
