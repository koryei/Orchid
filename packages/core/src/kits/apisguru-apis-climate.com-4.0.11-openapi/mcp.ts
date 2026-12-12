/**
 * Semantic MCP server exposing every operation of the Climate FieldView API.
 */
import { z } from "zod";
import { OrchidClient } from "./client";
import {
  activityIdSchema,
  attachmentContentsSchema,
  attachmentsSchema,
  binarySummary,
  boundaryIdSchema,
  chunkedUploadSchema,
  decodeBase64,
  execute,
  exportContentsSchema,
  exportIdSchema,
  farmOrganizationSchema,
  fetchBoundariesSchema,
  fieldIdSchema,
  fieldsSchema,
  layerListSchema,
  memoizeEmpty,
  operationsSchema,
  postExportSchema,
  postUploadSchema,
  resourceOwnerSchema,
  scoutingIdSchema,
  scoutingListSchema,
  uploadBoundarySchema,
  uploadIdSchema,
  uploadStatusesSchema,
  type McpTool,
  type McpToolResult,
} from "./mcp-schemas";

export type { McpTextContent, McpTool, McpToolResult } from "./mcp-schemas";

/** Semantic MCP server exposing every operation of the Climate FieldView API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-climate.com-4.0.11-openapi";
const SERVER_VERSION = "4.0.11";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "upload_boundary",
      description: "Upload a boundary geometry to POST /v4/boundaries and receive its boundary id.",
      method: "POST",
      path: "/v4/boundaries",
      operationId: "uploadBoundary",
      inputSchema: uploadBoundarySchema,
      handler: (input) =>
        execute(uploadBoundarySchema, input, async (parsed) =>
          client.uploadBoundary({ geometry: parsed.geometry })
        ),
    },
    {
      name: "fetch_boundaries",
      description: "Retrieve up to 10 boundaries by id via POST /v4/boundaries/query.",
      method: "POST",
      path: "/v4/boundaries/query",
      operationId: "fetchBoundaries",
      inputSchema: fetchBoundariesSchema,
      handler: (input) =>
        execute(fetchBoundariesSchema, input, async (parsed) => client.fetchBoundaries({ ids: parsed.ids })),
    },
    {
      name: "fetch_boundary_by_id",
      description: "Retrieve a single boundary by id from GET /v4/boundaries/{boundaryId}.",
      method: "GET",
      path: "/v4/boundaries/{boundaryId}",
      operationId: "fetchBoundaryById",
      inputSchema: boundaryIdSchema,
      handler: (input) =>
        execute(boundaryIdSchema, input, async (parsed) => client.fetchBoundaryById(parsed.boundaryId)),
    },
    {
      name: "post_export",
      description: "Initiate a data export request via POST /v4/exports and receive the export id.",
      method: "POST",
      path: "/v4/exports",
      operationId: "postExport",
      inputSchema: postExportSchema,
      handler: (input) =>
        execute(postExportSchema, input, async (parsed) =>
          client.postExport({ contentType: parsed.contentType, definition: parsed.definition })
        ),
    },
    {
      name: "fetch_export_contents_by_id",
      description: "Download the binary contents of a processed export from GET /v4/exports/{exportId}/contents.",
      method: "GET",
      path: "/v4/exports/{exportId}/contents",
      operationId: "fetchExportContentsById",
      inputSchema: exportContentsSchema,
      handler: (input) =>
        execute(exportContentsSchema, input, async (parsed) =>
          binarySummary(
            await client.fetchExportContentsById(parsed.exportId, {
              accept: parsed.accept,
              range: parsed.range,
            })
          )
        ),
    },
    {
      name: "fetch_export_status_by_id",
      description: "Check the processing status of an export from GET /v4/exports/{exportId}/status.",
      method: "GET",
      path: "/v4/exports/{exportId}/status",
      operationId: "fetchExportStatusById",
      inputSchema: exportIdSchema,
      handler: (input) =>
        execute(exportIdSchema, input, async (parsed) => client.fetchExportStatusById(parsed.exportId)),
    },
    {
      name: "fetch_farm_organization_by_type_and_id",
      description:
        "Retrieve a farm organization by type and id from GET /v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}.",
      method: "GET",
      path: "/v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}",
      operationId: "fetchFarmOrganizationByTypeAndId",
      inputSchema: farmOrganizationSchema,
      handler: (input) =>
        execute(farmOrganizationSchema, input, async (parsed) =>
          client.fetchFarmOrganizationByTypeAndId(parsed.farmOrganizationType, parsed.farmOrganizationId)
        ),
    },
    {
      name: "fetch_fields",
      description: "List fields owned by the authenticated user from GET /v4/fields, optionally filtered by name.",
      method: "GET",
      path: "/v4/fields",
      operationId: "fetchFields",
      inputSchema: fieldsSchema,
      handler: (input) => execute(fieldsSchema, input, async (parsed) => client.fetchFields(parsed)),
    },
    {
      name: "fetch_all_fields",
      description: "List every field the user can access from GET /v4/fields/all, including shared fields.",
      method: "GET",
      path: "/v4/fields/all",
      operationId: "fetchAllFields",
      inputSchema: fieldsSchema,
      handler: (input) => execute(fieldsSchema, input, async (parsed) => client.fetchAllFields(parsed)),
    },
    {
      name: "fetch_field_by_id",
      description: "Retrieve a specific field by id from GET /v4/fields/{fieldId}.",
      method: "GET",
      path: "/v4/fields/{fieldId}",
      operationId: "fetchFieldById",
      inputSchema: fieldIdSchema,
      handler: (input) => execute(fieldIdSchema, input, async (parsed) => client.fetchFieldById(parsed.fieldId)),
    },
    {
      name: "fetch_application_activities",
      description: "List as-applied activity layers from GET /v4/layers/asApplied.",
      method: "GET",
      path: "/v4/layers/asApplied",
      operationId: "get_/v4/layers/asApplied",
      inputSchema: layerListSchema,
      handler: (input) =>
        execute(layerListSchema, input, async (parsed) => client.fetchApplicationActivities(parsed)),
    },
    {
      name: "fetch_application_activity_contents",
      description: "Download the raw application activity archive from GET /v4/layers/asApplied/{activityId}/contents.",
      method: "GET",
      path: "/v4/layers/asApplied/{activityId}/contents",
      operationId: "get_/v4/layers/asApplied/{activityId}/contents",
      inputSchema: activityIdSchema,
      handler: (input) =>
        execute(activityIdSchema, input, async (parsed) =>
          binarySummary(
            await client.fetchApplicationActivityContents(parsed.activityId, {
              accept: parsed.accept,
              range: parsed.range,
            })
          )
        ),
    },
    {
      name: "fetch_harvest_activities",
      description: "List as-harvested activity layers from GET /v4/layers/asHarvested.",
      method: "GET",
      path: "/v4/layers/asHarvested",
      operationId: "get_/v4/layers/asHarvested",
      inputSchema: layerListSchema,
      handler: (input) => execute(layerListSchema, input, async (parsed) => client.fetchHarvestActivities(parsed)),
    },
    {
      name: "fetch_harvest_activity_contents",
      description: "Download the raw harvest activity archive from GET /v4/layers/asHarvested/{activityId}/contents.",
      method: "GET",
      path: "/v4/layers/asHarvested/{activityId}/contents",
      operationId: "get_/v4/layers/asHarvested/{activityId}/contents",
      inputSchema: activityIdSchema,
      handler: (input) =>
        execute(activityIdSchema, input, async (parsed) =>
          binarySummary(
            await client.fetchHarvestActivityContents(parsed.activityId, {
              accept: parsed.accept,
              range: parsed.range,
            })
          )
        ),
    },
    {
      name: "fetch_planting_activities",
      description: "List as-planted activity layers from GET /v4/layers/asPlanted.",
      method: "GET",
      path: "/v4/layers/asPlanted",
      operationId: "get_/v4/layers/asPlanted",
      inputSchema: layerListSchema,
      handler: (input) => execute(layerListSchema, input, async (parsed) => client.fetchPlantingActivities(parsed)),
    },
    {
      name: "fetch_planting_activity_contents",
      description: "Download the raw planting activity archive from GET /v4/layers/asPlanted/{activityId}/contents.",
      method: "GET",
      path: "/v4/layers/asPlanted/{activityId}/contents",
      operationId: "get_/v4/layers/asPlanted/{activityId}/contents",
      inputSchema: activityIdSchema,
      handler: (input) =>
        execute(activityIdSchema, input, async (parsed) =>
          binarySummary(
            await client.fetchPlantingActivityContents(parsed.activityId, {
              accept: parsed.accept,
              range: parsed.range,
            })
          )
        ),
    },
    {
      name: "fetch_scouting_observations",
      description: "List scouting observations created or updated by the user from GET /v4/layers/scoutingObservations.",
      method: "GET",
      path: "/v4/layers/scoutingObservations",
      operationId: "get_/v4/layers/scoutingObservations",
      inputSchema: scoutingListSchema,
      handler: (input) =>
        execute(scoutingListSchema, input, async (parsed) => client.fetchScoutingObservations(parsed)),
    },
    {
      name: "fetch_scouting_observation_by_id",
      description:
        "Retrieve an individual scouting observation from GET /v4/layers/scoutingObservations/{scoutingObservationId}.",
      method: "GET",
      path: "/v4/layers/scoutingObservations/{scoutingObservationId}",
      operationId: "get_/v4/layers/scoutingObservations/{scoutingObservationId}",
      inputSchema: scoutingIdSchema,
      handler: (input) =>
        execute(scoutingIdSchema, input, async (parsed) =>
          client.fetchScoutingObservationById(parsed.scoutingObservationId)
        ),
    },
    {
      name: "fetch_scouting_observation_attachments",
      description:
        "List attachments of a scouting observation from GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments.",
      method: "GET",
      path: "/v4/layers/scoutingObservations/{scoutingObservationId}/attachments",
      operationId: "get_/v4/layers/scoutingObservations/{scoutingObservationId}/attachments",
      inputSchema: attachmentsSchema,
      handler: (input) =>
        execute(attachmentsSchema, input, async (parsed) =>
          client.fetchScoutingObservationAttachments(parsed.scoutingObservationId, parsed)
        ),
    },
    {
      name: "fetch_scouting_observation_attachment_contents",
      description:
        "Download the binary attachment of a scouting observation from GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents.",
      method: "GET",
      path: "/v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents",
      operationId: "get_/v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents",
      inputSchema: attachmentContentsSchema,
      handler: (input) =>
        execute(attachmentContentsSchema, input, async (parsed) =>
          binarySummary(
            await client.fetchScoutingObservationAttachmentContents(
              parsed.scoutingObservationId,
              parsed.attachmentId,
              { accept: parsed.accept, range: parsed.range }
            )
          )
        ),
    },
    {
      name: "fetch_operations",
      description: "List the operations accessible to the user from GET /v4/operations/all.",
      method: "GET",
      path: "/v4/operations/all",
      operationId: "fetchOperations",
      inputSchema: operationsSchema,
      handler: (input) =>
        execute(operationsSchema, input, async (parsed) =>
          client.fetchOperations({ resourceOwnerId: parsed.resourceOwnerId })
        ),
    },
    {
      name: "get_resource_owner",
      description: "Retrieve a resource owner by id from GET /v4/resourceOwners/{resourceOwnerId}.",
      method: "GET",
      path: "/v4/resourceOwners/{resourceOwnerId}",
      operationId: "getResourceOwner",
      inputSchema: resourceOwnerSchema,
      handler: (input) =>
        execute(resourceOwnerSchema, input, async (parsed) => client.getResourceOwner(parsed.resourceOwnerId)),
    },
    {
      name: "post_upload",
      description: "Initiate a new upload via POST /v4/uploads and receive the upload id.",
      method: "POST",
      path: "/v4/uploads",
      operationId: "postUpload",
      inputSchema: postUploadSchema,
      handler: (input) =>
        execute(postUploadSchema, input, async (parsed) =>
          client.postUpload(
            {
              contentType: parsed.contentType,
              md5: parsed.md5,
              length: parsed.length,
              metadata: parsed.metadata,
            },
            { recipientEmail: parsed.recipientEmail }
          )
        ),
    },
    {
      name: "fetch_upload_statuses",
      description: "Retrieve upload statuses in batch from POST /v4/uploads/status/query.",
      method: "POST",
      path: "/v4/uploads/status/query",
      operationId: "fetchUploadStatuses",
      inputSchema: uploadStatusesSchema,
      handler: (input) =>
        execute(uploadStatusesSchema, input, async (parsed) => client.fetchUploadStatuses({ ids: parsed.ids })),
    },
    {
      name: "chunked_upload",
      description: "Send a base64 encoded chunk of upload data via PUT /v4/uploads/{uploadId}.",
      method: "PUT",
      path: "/v4/uploads/{uploadId}",
      operationId: "chunkedUpload",
      inputSchema: chunkedUploadSchema,
      handler: (input) =>
        execute(chunkedUploadSchema, input, async (parsed) => {
          await client.chunkedUpload(parsed.uploadId, decodeBase64(parsed.data), {
            contentRange: parsed.contentRange,
            contentType: parsed.contentType,
          });
          return { uploadId: parsed.uploadId, accepted: true };
        }),
    },
    {
      name: "fetch_upload_status_by_id",
      description: "Retrieve the status of one upload from GET /v4/uploads/{uploadId}/status.",
      method: "GET",
      path: "/v4/uploads/{uploadId}/status",
      operationId: "fetchUploadStatusById",
      inputSchema: uploadIdSchema,
      handler: (input) =>
        execute(uploadIdSchema, input, async (parsed) => client.fetchUploadStatusById(parsed.uploadId)),
    },
  ];
  const fast: McpTool[] = [];
  for (const tool of tools) {
    fast.push({ ...tool, inputSchema: memoizeEmpty(tool.inputSchema) });
  }
  return fast;
}

/** Prebuilt discovery listing: names, descriptions and schemas never change. */
type ToolListing = readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];

interface ServerCache {
  readonly listing: ToolListing;
  readonly byName: ReadonlyMap<string, McpTool>;
}

const serverCache = new WeakMap<readonly McpTool[], ServerCache>();

function cacheFor(tools: readonly McpTool[]): ServerCache {
  const cached = serverCache.get(tools);
  if (cached !== undefined) {
    return cached;
  }
  const listing: ToolListing = tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
  const byName = new Map<string, McpTool>();
  for (const tool of tools) {
    byName.set(tool.name, tool);
  }
  const built: ServerCache = { listing, byName };
  serverCache.set(tools, built);
  return built;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const cached = cacheFor(tools);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => cached.listing,
    callTool: async (name, input) => {
      const tool = cached.byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
