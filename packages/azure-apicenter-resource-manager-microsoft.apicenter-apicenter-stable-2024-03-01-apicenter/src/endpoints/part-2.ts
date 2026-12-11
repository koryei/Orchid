import type { EndpointRow } from "./types";
import { API, VERSION, WORKSPACE } from "./base";

/** APIs, deployments and API versions. */
export const PART_2: EndpointRow[] = [
  ["GET", `${WORKSPACE}/apis`, "Apis_List", "f"],
  ["GET", API, "Apis_Get"],
  ["PUT", API, "Apis_CreateOrUpdate", "b"],
  ["DELETE", API, "Apis_Delete"],
  ["HEAD", API, "Apis_Head"],

  ["GET", `${API}/deployments`, "Deployments_List", "f"],
  ["GET", `${API}/deployments/{deploymentName}`, "Deployments_Get"],
  ["PUT", `${API}/deployments/{deploymentName}`, "Deployments_CreateOrUpdate", "b"],
  ["DELETE", `${API}/deployments/{deploymentName}`, "Deployments_Delete"],
  ["HEAD", `${API}/deployments/{deploymentName}`, "Deployments_Head"],

  ["GET", `${API}/versions`, "ApiVersions_List", "f"],
  ["GET", VERSION, "ApiVersions_Get"],
  ["PUT", VERSION, "ApiVersions_CreateOrUpdate", "b"],
  ["DELETE", VERSION, "ApiVersions_Delete"],
  ["HEAD", VERSION, "ApiVersions_Head"],
];
