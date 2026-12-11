import type { EndpointRow } from "./types";

/** Workspace file-system and Git operations rooted at `/v1beta1/{workspace}`. */
export const PART_2: readonly EndpointRow[] = [
  ["GET", "/v1beta1/{workspace}:fetchFileDiff", "dataform.projects.locations.repositories.workspaces.fetchFileDiff"],
  ["POST", "/v1beta1/{workspace}:installNpmPackages", "dataform.projects.locations.repositories.workspaces.installNpmPackages"],
  ["POST", "/v1beta1/{workspace}:makeDirectory", "dataform.projects.locations.repositories.workspaces.makeDirectory"],
  ["POST", "/v1beta1/{workspace}:moveDirectory", "dataform.projects.locations.repositories.workspaces.moveDirectory"],
  ["POST", "/v1beta1/{workspace}:moveFile", "dataform.projects.locations.repositories.workspaces.moveFile"],
  ["GET", "/v1beta1/{workspace}:queryDirectoryContents", "dataform.projects.locations.repositories.workspaces.queryDirectoryContents"],
  ["GET", "/v1beta1/{workspace}:readFile", "dataform.projects.locations.repositories.workspaces.readFile"],
  ["POST", "/v1beta1/{workspace}:removeDirectory", "dataform.projects.locations.repositories.workspaces.removeDirectory"],
  ["POST", "/v1beta1/{workspace}:removeFile", "dataform.projects.locations.repositories.workspaces.removeFile"],
  ["GET", "/v1beta1/{workspace}:searchFiles", "dataform.projects.locations.repositories.workspaces.searchFiles"],
  ["POST", "/v1beta1/{workspace}:writeFile", "dataform.projects.locations.repositories.workspaces.writeFile"],
];
