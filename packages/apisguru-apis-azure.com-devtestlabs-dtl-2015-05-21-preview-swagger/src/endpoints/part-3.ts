import { LABS_GROUP, type EndpointRow } from "./base";

/** Virtual networks, the lab resource itself, and lab-scoped actions. */
export const PART_THREE: readonly EndpointRow[] = [
  ["GET", `${LABS_GROUP}/{labName}/virtualnetworks`, "VirtualNetwork_List"],
  ["DELETE", `${LABS_GROUP}/{labName}/virtualnetworks/{name}`, "VirtualNetwork_DeleteResource"],
  ["GET", `${LABS_GROUP}/{labName}/virtualnetworks/{name}`, "VirtualNetwork_GetResource"],
  ["PATCH", `${LABS_GROUP}/{labName}/virtualnetworks/{name}`, "VirtualNetwork_PatchResource"],
  ["PUT", `${LABS_GROUP}/{labName}/virtualnetworks/{name}`, "VirtualNetwork_CreateOrUpdateResource"],
  ["DELETE", `${LABS_GROUP}/{name}`, "Lab_DeleteResource"],
  ["GET", `${LABS_GROUP}/{name}`, "Lab_GetResource"],
  ["PATCH", `${LABS_GROUP}/{name}`, "Lab_PatchResource"],
  ["PUT", `${LABS_GROUP}/{name}`, "Lab_CreateOrUpdateResource"],
  ["POST", `${LABS_GROUP}/{name}/createEnvironment`, "Lab_CreateEnvironment"],
  ["POST", `${LABS_GROUP}/{name}/generateUploadUri`, "Lab_GenerateUploadUri"],
  ["POST", `${LABS_GROUP}/{name}/listVhds`, "Lab_ListVhds"],
];
