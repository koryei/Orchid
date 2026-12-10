/**
 * Semantic MCP server for the Amazon FinSpace Data API (2020-07-13).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  FinSpaceDataClient,
  type ApplicationPermission,
  type ClientToken,
  type DataViewDestinationTypeParams,
  type DatasetOwnerInfo,
  type DatasetKind,
  type JsonObject,
  type LocationType,
  type PermissionGroupParams,
  type SchemaUnion,
  type StringMap,
  type UserType,
} from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(26)
  .describe("FinSpace identifier, 1-26 characters (dataset, changeset, dataview, group or user ID).");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Idempotency token; retries with the same token return the original result.");

const paginationTokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results per page (1-100).");

const stringMapSchema = z
  .record(z.string().max(128), z.string().max(1000))
  .describe("Map of parameter name to value, e.g. { s3SourcePath, sourceType }.");

const changeTypeSchema = z
  .enum(["REPLACE", "APPEND", "MODIFY"])
  .describe("How the Changeset is applied to the Dataset.");

const datasetKindSchema = z
  .enum(["TABULAR", "NON_TABULAR"])
  .describe("Format in which Dataset data is structured.");

const userTypeSchema = z
  .enum(["SUPER_USER", "APP_USER"])
  .describe("Type of user account.");

const apiAccessSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("Whether the user may call API operations.");

const applicationPermissionSchema = z
  .enum([
    "CreateDataset",
    "ManageClusters",
    "ManageUsersAndGroups",
    "ManageAttributeSets",
    "ViewAuditData",
    "AccessNotebooks",
    "GetTemporaryCredentials",
  ])
  .describe("FinSpace application permission granted to a permission group.");

const schemaDefinitionSchema = z
  .object({
    columns: z
      .array(
        z.object({
          dataType: z
            .enum([
              "STRING",
              "CHAR",
              "INTEGER",
              "TINYINT",
              "SMALLINT",
              "BIGINT",
              "FLOAT",
              "DOUBLE",
              "DATE",
              "DATETIME",
              "BOOLEAN",
              "BINARY",
            ])
            .optional()
            .describe("Data type of the column."),
          columnName: z.string().max(126).optional().describe("Name of the column."),
          columnDescription: z
            .string()
            .max(512)
            .optional()
            .describe("Description of the column."),
        })
      )
      .optional()
      .describe("Column definitions of the tabular schema."),
    primaryKeyColumns: z
      .array(z.string())
      .optional()
      .describe("Column names that form the primary key."),
  })
  .describe("Definition for a schema on a tabular Dataset.");

const schemaUnionSchema: z.ZodType<SchemaUnion> = z
  .object({ tabularSchemaConfig: schemaDefinitionSchema.optional() })
  .describe("Union of schema types; use tabularSchemaConfig for tabular Datasets.");

const datasetOwnerInfoSchema: z.ZodType<DatasetOwnerInfo> = z
  .object({
    name: z.string().min(1).max(250).optional().describe("Name of the Dataset owner."),
    phoneNumber: z.string().min(10).max(20).optional().describe("Phone number of the owner."),
    email: z.string().min(4).max(320).optional().describe("Email address of the owner."),
  })
  .describe("Contact information for a Dataset owner.");

const permissionGroupParamsSchema: z.ZodType<PermissionGroupParams> = z
  .object({
    permissionGroupId: idSchema.optional(),
    datasetPermissions: z
      .array(z.object({ permission: z.string().max(250).optional() }))
      .optional()
      .describe("Resource permissions such as ViewDatasetDetails or DeleteDataset."),
  })
  .describe("Permission group parameters for Dataset permissions.");

const destinationTypeParamsSchema: z.ZodType<DataViewDestinationTypeParams> = z
  .object({
    destinationType: z.enum(["GLUE_TABLE", "S3"]).describe("Destination type for the Dataview."),
    s3DestinationExportFileFormat: z
      .enum(["PARQUET", "DELIMITED_TEXT"])
      .optional()
      .describe("Export file format when the destination type is S3."),
    s3DestinationExportFileFormatOptions: z
      .record(z.string(), z.string())
      .optional()
      .describe('Format options, e.g. { "header": "true", "delimiter": ",", "compression": "gzip" }.'),
  })
  .describe("Structure for the Dataview destination type parameters.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FinSpaceDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: FinSpaceDataClient) => Promise<unknown>;
}

let sharedClient: FinSpaceDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FinSpaceDataClient {
  if (sharedClient === null) {
    sharedClient = new FinSpaceDataClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: FinSpaceDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateUserToPermissionGroup",
    description: "Adds a user account to a permission group to grant FinSpace action permissions.",
    method: "POST",
    path: "/permission-group/{permissionGroupId}/users/{userId}",
    inputSchema: z.object({
      permissionGroupId: idSchema,
      userId: idSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.associateUserToPermissionGroup(input),
  }),
  defineTool({
    name: "DisassociateUserFromPermissionGroup",
    description: "Removes a user account from a permission group.",
    method: "DELETE",
    path: "/permission-group/{permissionGroupId}/users/{userId}",
    inputSchema: z.object({
      permissionGroupId: idSchema,
      userId: idSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.disassociateUserFromPermissionGroup(input),
  }),
  defineTool({
    name: "CreateChangeset",
    description: "Creates a new Changeset in a FinSpace Dataset.",
    method: "POST",
    path: "/datasets/{datasetId}/changesetsv2",
    inputSchema: z.object({
      datasetId: idSchema,
      changeType: changeTypeSchema,
      sourceParams: stringMapSchema,
      formatParams: stringMapSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createChangeset(input),
  }),
  defineTool({
    name: "ListChangesets",
    description: "Lists the FinSpace Changesets for a Dataset.",
    method: "GET",
    path: "/datasets/{datasetId}/changesetsv2",
    inputSchema: z.object({
      datasetId: idSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listChangesets(input),
  }),
  defineTool({
    name: "CreateDataView",
    description: "Creates a Dataview for a Dataset.",
    method: "POST",
    path: "/datasets/{datasetId}/dataviewsv2",
    inputSchema: z.object({
      datasetId: idSchema,
      destinationTypeParams: destinationTypeParamsSchema,
      clientToken: clientTokenSchema.optional(),
      autoUpdate: z.boolean().optional().describe("Whether the Dataview is updated automatically."),
      sortColumns: z.array(z.string()).optional().describe("Columns used for sorting the data."),
      partitionColumns: z
        .array(z.string())
        .optional()
        .describe("Ordered column names used to partition data."),
      asOfTimestamp: z
        .number()
        .int()
        .optional()
        .describe("Point in time for the Dataview, in milliseconds since the UTC epoch."),
    }),
    handler: (input, client) => client.createDataView(input),
  }),
  defineTool({
    name: "ListDataViews",
    description: "Lists all available Dataviews for a Dataset.",
    method: "GET",
    path: "/datasets/{datasetId}/dataviewsv2",
    inputSchema: z.object({
      datasetId: idSchema,
      nextToken: paginationTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listDataViews(input),
  }),
  defineTool({
    name: "CreateDataset",
    description: "Creates a new FinSpace Dataset.",
    method: "POST",
    path: "/datasetsv2",
    inputSchema: z.object({
      datasetTitle: z.string().min(1).max(255).describe("Display title for the Dataset."),
      kind: datasetKindSchema,
      permissionGroupParams: permissionGroupParamsSchema,
      clientToken: clientTokenSchema.optional(),
      datasetDescription: z
        .string()
        .max(1000)
        .optional()
        .describe("Description of the Dataset."),
      ownerInfo: datasetOwnerInfoSchema.optional(),
      alias: z
        .string()
        .regex(/^alias\/\S+/)
        .optional()
        .describe("Unique resource identifier for the Dataset, e.g. alias/my-dataset."),
      schemaDefinition: schemaUnionSchema.optional(),
    }),
    handler: (input, client) => client.createDataset(input),
  }),
  defineTool({
    name: "ListDatasets",
    description: "Lists all active Datasets that the caller has access to.",
    method: "GET",
    path: "/datasetsv2",
    inputSchema: z.object({
      nextToken: paginationTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listDatasets(input),
  }),
  defineTool({
    name: "CreatePermissionGroup",
    description: "Creates a group of permissions for actions a user can perform in FinSpace.",
    method: "POST",
    path: "/permission-group",
    inputSchema: z.object({
      name: z.string().min(1).max(255).describe("Name of the permission group."),
      applicationPermissions: z
        .array(applicationPermissionSchema)
        .describe("Application permissions granted to the group."),
      description: z
        .string()
        .min(1)
        .max(4000)
        .optional()
        .describe("Brief description of the permission group."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createPermissionGroup(input),
  }),
  defineTool({
    name: "CreateUser",
    description: "Creates a new user in FinSpace.",
    method: "POST",
    path: "/user",
    inputSchema: z.object({
      emailAddress: z
        .string()
        .min(4)
        .max(320)
        .regex(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,4}/)
        .describe("Unique email address of the user."),
      type: userTypeSchema,
      firstName: z.string().min(1).max(50).optional().describe("First name of the user."),
      lastName: z.string().min(1).max(50).optional().describe("Last name of the user."),
      ApiAccess: apiAccessSchema.optional(),
      apiAccessPrincipalArn: z
        .string()
        .min(20)
        .max(2048)
        .regex(/^arn:aws[a-z-]*:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
        .optional()
        .describe("ARN of the IAM role allowed to obtain credentials for this user."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createUser(input),
  }),
  defineTool({
    name: "DeleteDataset",
    description: "Deletes a FinSpace Dataset.",
    method: "DELETE",
    path: "/datasetsv2/{datasetId}",
    inputSchema: z.object({
      datasetId: idSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteDataset(input),
  }),
  defineTool({
    name: "GetDataset",
    description: "Returns information about a Dataset.",
    method: "GET",
    path: "/datasetsv2/{datasetId}",
    inputSchema: z.object({ datasetId: idSchema }),
    handler: (input, client) => client.getDataset(input),
  }),
  defineTool({
    name: "UpdateDataset",
    description: "Updates a FinSpace Dataset.",
    method: "PUT",
    path: "/datasetsv2/{datasetId}",
    inputSchema: z.object({
      datasetId: idSchema,
      datasetTitle: z.string().min(1).max(255).describe("Display title for the Dataset."),
      kind: datasetKindSchema,
      clientToken: clientTokenSchema.optional(),
      datasetDescription: z.string().max(1000).optional().describe("Description of the Dataset."),
      alias: z
        .string()
        .regex(/^alias\/\S+/)
        .optional()
        .describe("Unique resource identifier for the Dataset."),
      schemaDefinition: schemaUnionSchema.optional(),
    }),
    handler: (input, client) => client.updateDataset(input),
  }),
  defineTool({
    name: "DeletePermissionGroup",
    description: "Deletes a permission group. This action is irreversible.",
    method: "DELETE",
    path: "/permission-group/{permissionGroupId}",
    inputSchema: z.object({
      permissionGroupId: idSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deletePermissionGroup(input),
  }),
  defineTool({
    name: "GetPermissionGroup",
    description: "Retrieves the details of a specific permission group.",
    method: "GET",
    path: "/permission-group/{permissionGroupId}",
    inputSchema: z.object({ permissionGroupId: idSchema }),
    handler: (input, client) => client.getPermissionGroup(input),
  }),
  defineTool({
    name: "UpdatePermissionGroup",
    description: "Modifies the details of a permission group; the ID itself cannot be changed.",
    method: "PUT",
    path: "/permission-group/{permissionGroupId}",
    inputSchema: z.object({
      permissionGroupId: idSchema,
      name: z.string().min(1).max(255).optional().describe("Name of the permission group."),
      description: z
        .string()
        .min(1)
        .max(4000)
        .optional()
        .describe("Brief description of the permission group."),
      applicationPermissions: z
        .array(applicationPermissionSchema)
        .optional()
        .describe("Application permissions granted to the group."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updatePermissionGroup(input),
  }),
  defineTool({
    name: "DisableUser",
    description: "Denies access to the FinSpace web application and API for the specified user.",
    method: "POST",
    path: "/user/{userId}/disable",
    inputSchema: z.object({
      userId: idSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.disableUser(input),
  }),
  defineTool({
    name: "EnableUser",
    description: "Allows the specified user to access the FinSpace web application and API.",
    method: "POST",
    path: "/user/{userId}/enable",
    inputSchema: z.object({
      userId: idSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.enableUser(input),
  }),
  defineTool({
    name: "GetChangeset",
    description: "Get information about a Changeset.",
    method: "GET",
    path: "/datasets/{datasetId}/changesetsv2/{changesetId}",
    inputSchema: z.object({ datasetId: idSchema, changesetId: idSchema }),
    handler: (input, client) => client.getChangeset(input),
  }),
  defineTool({
    name: "UpdateChangeset",
    description: "Updates a FinSpace Changeset.",
    method: "PUT",
    path: "/datasets/{datasetId}/changesetsv2/{changesetId}",
    inputSchema: z.object({
      datasetId: idSchema,
      changesetId: idSchema,
      sourceParams: stringMapSchema,
      formatParams: stringMapSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateChangeset(input),
  }),
  defineTool({
    name: "GetDataView",
    description: "Gets information about a Dataview.",
    method: "GET",
    path: "/datasets/{datasetId}/dataviewsv2/{dataviewId}",
    inputSchema: z.object({ datasetId: idSchema, dataviewId: idSchema }),
    handler: (input, client) => client.getDataView(input),
  }),
  defineTool({
    name: "GetExternalDataViewAccessDetails",
    description: "Returns credentials to access an external Dataview from its S3 location.",
    method: "POST",
    path: "/datasets/{datasetId}/dataviewsv2/{dataviewId}/external-access-details",
    inputSchema: z.object({ datasetId: idSchema, dataviewId: idSchema }),
    handler: (input, client) => client.getExternalDataViewAccessDetails(input),
  }),
  defineTool({
    name: "GetProgrammaticAccessCredentials",
    description: "Requests programmatic credentials to use with the FinSpace SDK.",
    method: "GET",
    path: "/credentials/programmatic#environmentId",
    inputSchema: z.object({
      environmentId: z.string().min(1).max(26).describe("The FinSpace environment identifier."),
      durationInMinutes: z
        .number()
        .int()
        .min(60)
        .max(720)
        .optional()
        .describe("Time in minutes the credentials remain valid (60-720)."),
    }),
    handler: (input, client) => client.getProgrammaticAccessCredentials(input),
  }),
  defineTool({
    name: "GetUser",
    description: "Retrieves details for a specific user.",
    method: "GET",
    path: "/user/{userId}",
    inputSchema: z.object({ userId: idSchema }),
    handler: (input, client) => client.getUser(input),
  }),
  defineTool({
    name: "UpdateUser",
    description: "Modifies the details of the specified user account; the ID cannot be changed.",
    method: "PUT",
    path: "/user/{userId}",
    inputSchema: z.object({
      userId: idSchema,
      type: userTypeSchema.optional(),
      firstName: z.string().min(1).max(50).optional().describe("First name of the user."),
      lastName: z.string().min(1).max(50).optional().describe("Last name of the user."),
      apiAccess: apiAccessSchema.optional(),
      apiAccessPrincipalArn: z
        .string()
        .min(20)
        .max(2048)
        .regex(/^arn:aws[a-z-]*:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
        .optional()
        .describe("ARN of the IAM role allowed to obtain credentials for this user."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateUser(input),
  }),
  defineTool({
    name: "GetWorkingLocation",
    description: "Returns a temporary Amazon S3 location for staging or scratch work.",
    method: "POST",
    path: "/workingLocationV1",
    inputSchema: z.object({
      locationType: z
        .enum(["INGESTION", "SAGEMAKER"])
        .optional()
        .describe("Type of the working location.") as z.ZodType<LocationType | undefined>,
    }),
    handler: (input, client) => client.getWorkingLocation(input),
  }),
  defineTool({
    name: "ListPermissionGroups",
    description: "Lists all available permission groups in FinSpace.",
    method: "GET",
    path: "/permission-group#maxResults",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listPermissionGroups(input),
  }),
  defineTool({
    name: "ListPermissionGroupsByUser",
    description: "Lists all permission groups associated with a specific user account.",
    method: "GET",
    path: "/user/{userId}/permission-groups#maxResults",
    inputSchema: z.object({
      userId: idSchema,
      maxResults: maxResultsSchema,
      nextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listPermissionGroupsByUser(input),
  }),
  defineTool({
    name: "ListUsers",
    description: "Lists all available user accounts in FinSpace.",
    method: "GET",
    path: "/user#maxResults",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listUsers(input),
  }),
  defineTool({
    name: "ListUsersByPermissionGroup",
    description: "Lists details of all the users in a specific permission group.",
    method: "GET",
    path: "/permission-group/{permissionGroupId}/users#maxResults",
    inputSchema: z.object({
      permissionGroupId: idSchema,
      maxResults: maxResultsSchema,
      nextToken: paginationTokenSchema.optional(),
    }),
    handler: (input, client) => client.listUsersByPermissionGroup(input),
  }),
  defineTool({
    name: "ResetUserPassword",
    description: "Resets a user's password and returns a temporary one valid for seven days.",
    method: "POST",
    path: "/user/{userId}/password",
    inputSchema: z.object({
      userId: idSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.resetUserPassword(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: FinSpaceDataClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Map of parameter name to value, re-exported for tool consumers. */
export type FinSpaceStringMap = StringMap;
/** FinSpace identifier type, re-exported for tool consumers. */
export type FinSpaceId = string;
/** Idempotency token type, re-exported for tool consumers. */
export type FinSpaceClientToken = ClientToken;
/** Dataset kind, re-exported for tool consumers. */
export type FinSpaceDatasetKind = DatasetKind;
/** User type, re-exported for tool consumers. */
export type FinSpaceUserType = UserType;
/** Application permission, re-exported for tool consumers. */
export type FinSpaceApplicationPermission = ApplicationPermission;
