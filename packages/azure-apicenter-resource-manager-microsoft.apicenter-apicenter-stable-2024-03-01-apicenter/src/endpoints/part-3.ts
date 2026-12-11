import type { EndpointRow } from "./types";
import { DEFINITION, VERSION, WORKSPACE } from "./base";

/** API definitions, specification export/import and environments. */
export const PART_3: EndpointRow[] = [
  ["GET", `${VERSION}/definitions`, "ApiDefinitions_List", "f"],
  ["GET", DEFINITION, "ApiDefinitions_Get"],
  ["PUT", DEFINITION, "ApiDefinitions_CreateOrUpdate", "b"],
  ["DELETE", DEFINITION, "ApiDefinitions_Delete"],
  ["HEAD", DEFINITION, "ApiDefinitions_Head"],
  ["POST", `${DEFINITION}/exportSpecification`, "ApiDefinitions_ExportSpecification"],
  ["POST", `${DEFINITION}/importSpecification`, "ApiDefinitions_ImportSpecification", "b"],

  ["GET", `${WORKSPACE}/environments`, "Environments_List", "f"],
  ["GET", `${WORKSPACE}/environments/{environmentName}`, "Environments_Get"],
  ["PUT", `${WORKSPACE}/environments/{environmentName}`, "Environments_CreateOrUpdate", "b"],
  ["DELETE", `${WORKSPACE}/environments/{environmentName}`, "Environments_Delete"],
  ["HEAD", `${WORKSPACE}/environments/{environmentName}`, "Environments_Head"],
];
