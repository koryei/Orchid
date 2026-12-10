import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GuestDiagnosticSettingsAssociationList,
  type GuestDiagnosticSettingsAssociationResource,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the association API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-monitor-guestdiagnosticsettingsassociation_api-2018-06-01-preview";
const SERVER_VERSION = "0.0.1";

const ASSOCIATIONS_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/microsoft.insights/guestDiagnosticSettingsAssociations";
const ASSOCIATIONS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettingsAssociations";
const ASSOCIATION =
  "/{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription Id");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const resourceUriSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the resource, including the resource name and resource type, " +
      "e.g. subscriptions/{subscriptionId}/resourceGroups/{group}/providers/Microsoft.Compute/virtualMachines/{vm}"
  );

const associationNameSchema = z
  .string()
  .min(1)
  .describe("The name of the diagnostic settings association");

const associationPropertiesSchema = z
  .object({
    guestDiagnosticSettingsName: z.string().min(1).describe("The guest diagnostic settings name"),
  })
  .strict();

const associationResourceSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: associationPropertiesSchema,
  })
  .strict();

const associationPatchSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: associationPropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const associationParamsSchema = z
  .object({
    resourceUri: resourceUriSchema,
    associationName: associationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const associationBodySchema = z
  .object({
    resourceUri: resourceUriSchema,
    associationName: associationNameSchema,
    apiVersion: apiVersionSchema,
    body: associationResourceSchema,
  })
  .strict();

const associationPatchParamsSchema = z
  .object({
    resourceUri: resourceUriSchema,
    associationName: associationNameSchema,
    apiVersion: apiVersionSchema,
    body: associationPatchSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "guest_diagnostics_settings_association_list",
      description: `Get a list of all guest diagnostic settings association in a subscription from GET ${ASSOCIATIONS_BY_SUBSCRIPTION}.`,
      method: "GET",
      path: ASSOCIATIONS_BY_SUBSCRIPTION,
      operationId: "GuestDiagnosticsSettingsAssociation_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<GuestDiagnosticSettingsAssociationList> =>
          client.list({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "guest_diagnostics_settings_association_list_by_resource_group",
      description: `Get a list of all guest diagnostic settings association in a resource group from GET ${ASSOCIATIONS_BY_RESOURCE_GROUP}.`,
      method: "GET",
      path: ASSOCIATIONS_BY_RESOURCE_GROUP,
      operationId: "GuestDiagnosticsSettingsAssociation_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsAssociationList> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "guest_diagnostics_settings_association_get",
      description: `Gets guest diagnostics association settings from GET ${ASSOCIATION}.`,
      method: "GET",
      path: ASSOCIATION,
      operationId: "GuestDiagnosticsSettingsAssociation_Get",
      inputSchema: associationParamsSchema,
      handler: (input) =>
        run(
          associationParamsSchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsAssociationResource> =>
            client.get({
              resourceUri: parsed.resourceUri,
              associationName: parsed.associationName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "guest_diagnostics_settings_association_create_or_update",
      description: `Creates or updates guest diagnostics settings association from PUT ${ASSOCIATION}.`,
      method: "PUT",
      path: ASSOCIATION,
      operationId: "GuestDiagnosticsSettingsAssociation_CreateOrUpdate",
      inputSchema: associationBodySchema,
      handler: (input) =>
        run(
          associationBodySchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsAssociationResource> =>
            client.createOrUpdate(
              {
                resourceUri: parsed.resourceUri,
                associationName: parsed.associationName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "guest_diagnostics_settings_association_update",
      description: `Updates an existing guestDiagnosticsSettingsAssociation resource from PATCH ${ASSOCIATION}.`,
      method: "PATCH",
      path: ASSOCIATION,
      operationId: "GuestDiagnosticsSettingsAssociation_Update",
      inputSchema: associationPatchParamsSchema,
      handler: (input) =>
        run(
          associationPatchParamsSchema,
          input,
          async (parsed): Promise<GuestDiagnosticSettingsAssociationResource> =>
            client.update(
              {
                resourceUri: parsed.resourceUri,
                associationName: parsed.associationName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "guest_diagnostics_settings_association_delete",
      description: `Delete guest diagnostics association settings from DELETE ${ASSOCIATION}.`,
      method: "DELETE",
      path: ASSOCIATION,
      operationId: "GuestDiagnosticsSettingsAssociation_Delete",
      inputSchema: associationParamsSchema,
      handler: (input) =>
        run(associationParamsSchema, input, async (parsed): Promise<void> => {
          await client.delete({
            resourceUri: parsed.resourceUri,
            associationName: parsed.associationName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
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

export type { ClientOptions };
