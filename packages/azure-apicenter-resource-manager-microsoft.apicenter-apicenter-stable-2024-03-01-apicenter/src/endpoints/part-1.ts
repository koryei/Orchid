import type { EndpointRow } from "./types";
import { SERVICE, SERVICE_COLLECTION, SUBSCRIPTION } from "./base";

/** Operations, services, metadata schemas and workspaces. */
export const PART_1: EndpointRow[] = [
  ["GET", "/providers/Microsoft.ApiCenter/operations", "Operations_List"],

  ["GET", `${SUBSCRIPTION}/providers/Microsoft.ApiCenter/services`, "Services_ListBySubscription"],
  ["GET", SERVICE_COLLECTION, "Services_ListByResourceGroup"],
  ["GET", SERVICE, "Services_Get"],
  ["PUT", SERVICE, "Services_CreateOrUpdate", "b"],
  ["PATCH", SERVICE, "Services_Update", "b"],
  ["DELETE", SERVICE, "Services_Delete"],
  ["POST", `${SERVICE}/exportMetadataSchema`, "Services_ExportMetadataSchema", "b"],

  ["GET", `${SERVICE}/metadataSchemas`, "MetadataSchemas_List", "f"],
  ["GET", `${SERVICE}/metadataSchemas/{metadataSchemaName}`, "MetadataSchemas_Get"],
  ["PUT", `${SERVICE}/metadataSchemas/{metadataSchemaName}`, "MetadataSchemas_CreateOrUpdate", "b"],
  ["DELETE", `${SERVICE}/metadataSchemas/{metadataSchemaName}`, "MetadataSchemas_Delete"],
  ["HEAD", `${SERVICE}/metadataSchemas/{metadataSchemaName}`, "MetadataSchemas_Head"],

  ["GET", `${SERVICE}/workspaces`, "Workspaces_List", "f"],
  ["GET", `${SERVICE}/workspaces/{workspaceName}`, "Workspaces_Get"],
  ["PUT", `${SERVICE}/workspaces/{workspaceName}`, "Workspaces_CreateOrUpdate", "b"],
  ["DELETE", `${SERVICE}/workspaces/{workspaceName}`, "Workspaces_Delete"],
  ["HEAD", `${SERVICE}/workspaces/{workspaceName}`, "Workspaces_Head"],
];
