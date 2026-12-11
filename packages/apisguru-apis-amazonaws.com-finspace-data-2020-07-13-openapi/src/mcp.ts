/**
 * Semantic MCP server for the Amazon FinSpace Data API (2020-07-13).
 *
 * Every OpenAPI operation becomes exactly one MCP tool with a strict Zod
 * input schema and a real handler wired to the SDK client. Tools are built by
 * looping over the compact operation table in `./rows`: the schema's required
 * fields are derived from the `{placeholders}` of the path (and the `#` query
 * keys documented after it), so 100% endpoint coverage needs no hand-written
 * tool definitions.
 */
import { z } from "zod";
import { FinSpaceDataClient, type JsonObject } from "./client";
import { ROWS, pathParamNames, rowParts, rowName } from "./rows";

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

/** Field schemas shared by the generated tool input schemas. */
const FIELDS: Record<string, z.ZodTypeAny> = {
  clientToken: clientTokenSchema,
  nextToken: paginationTokenSchema,
  maxResults: maxResultsSchema,
  environmentId: z.string().min(1).max(26).describe("The FinSpace environment identifier."),
  durationInMinutes: z
    .number()
    .int()
    .min(60)
    .max(720)
    .optional()
    .describe("Time in minutes the credentials remain valid (60-720)."),
  changeType: z
    .enum(["REPLACE", "APPEND", "MODIFY"])
    .describe("How the Changeset is applied to the Dataset."),
  sourceParams: z
    .record(z.string(), z.string())
    .describe("Map of parameter name to value, e.g. { s3SourcePath, sourceType }."),
  formatParams: z
    .record(z.string(), z.string())
    .describe("Map of format parameter name to value, e.g. { formatType: CSV }."),
  kind: z.enum(["TABULAR", "NON_TABULAR"]).describe("Format in which Dataset data is structured."),
  type: z.enum(["SUPER_USER", "APP_USER"]).describe("Type of user account."),
  locationType: z
    .enum(["INGESTION", "SAGEMAKER"])
    .optional()
    .describe("Type of the working location."),
  datasetTitle: z.string().min(1).max(255).describe("Display title for the Dataset."),
  name: z.string().min(1).max(255).describe("Name of the permission group."),
  emailAddress: z.string().min(4).max(320).describe("Unique email address of the user."),
  applicationPermissions: z
    .array(
      z.enum([
        "CreateDataset",
        "ManageClusters",
        "ManageUsersAndGroups",
        "ManageAttributeSets",
        "ViewAuditData",
        "AccessNotebooks",
        "GetTemporaryCredentials",
      ])
    )
    .describe("Application permissions granted to the group."),
  permissionGroupParams: z
    .object({
      permissionGroupId: idSchema.optional(),
      datasetPermissions: z
        .array(z.object({ permission: z.string().max(250).optional() }))
        .optional()
        .describe("Resource permissions such as ViewDatasetDetails or DeleteDataset."),
    })
    .describe("Permission group parameters for Dataset permissions."),
  destinationTypeParams: z
    .object({
      destinationType: z.enum(["GLUE_TABLE", "S3"]).describe("Destination type for the Dataview."),
      s3DestinationExportFileFormat: z.enum(["PARQUET", "DELIMITED_TEXT"]).optional(),
      s3DestinationExportFileFormatOptions: z.record(z.string(), z.string()).optional(),
    })
    .describe("Structure for the Dataview destination type parameters."),
  ownerInfo: z
    .object({
      name: z.string().min(1).max(250).optional(),
      phoneNumber: z.string().min(10).max(20).optional(),
      email: z.string().min(4).max(320).optional(),
    })
    .optional()
    .describe("Contact information for a Dataset owner."),
  schemaDefinition: z
    .object({
      tabularSchemaConfig: z
        .object({
          columns: z
            .array(
              z.object({
                dataType: z.string().optional(),
                columnName: z.string().max(126).optional(),
                columnDescription: z.string().max(512).optional(),
              })
            )
            .optional(),
          primaryKeyColumns: z.array(z.string()).optional(),
        })
        .optional(),
    })
    .optional()
    .describe("Definition for a schema on a tabular Dataset."),
  alias: z.string().optional().describe("Unique resource identifier, e.g. alias/my-dataset."),
  datasetDescription: z.string().max(1000).optional().describe("Description of the Dataset."),
  description: z.string().min(1).max(4000).optional().describe("Brief description."),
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
  firstName: z.string().min(1).max(50).optional().describe("First name of the user."),
  lastName: z.string().min(1).max(50).optional().describe("Last name of the user."),
  ApiAccess: z.enum(["ENABLED", "DISABLED"]).optional().describe("Whether the user may call API."),
  apiAccess: z.enum(["ENABLED", "DISABLED"]).optional().describe("Whether the user may call API."),
  apiAccessPrincipalArn: z
    .string()
    .min(20)
    .max(2048)
    .optional()
    .describe("ARN of the IAM role allowed to obtain credentials for this user."),
};

/** Additional required body fields per operation, beyond path and query. */
const REQUIRED: Record<string, readonly string[]> = {
  CreateChangeset: ["changeType", "sourceParams", "formatParams"],
  UpdateChangeset: ["sourceParams", "formatParams"],
  CreateDataView: ["destinationTypeParams"],
  CreateDataset: ["datasetTitle", "kind", "permissionGroupParams"],
  UpdateDataset: ["datasetTitle", "kind"],
  CreatePermissionGroup: ["name", "applicationPermissions"],
  CreateUser: ["emailAddress", "type"],
};

/** Optional body fields offered by list-style operations. */
const PAGING = ["nextToken", "maxResults"] as const;

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FinSpaceDataClient) => Promise<unknown>;
}

let sharedClient: FinSpaceDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FinSpaceDataClient {
  if (sharedClient === null) sharedClient = new FinSpaceDataClient();
  return sharedClient;
}

/** Schema for one field: an explicit constraint when known, a string otherwise. */
function fieldSchema(name: string): z.ZodTypeAny {
  return FIELDS[name] ?? z.string().describe(`Value of the ${name} parameter.`);
}

/** Adds `name` to the shape unless a required entry already claimed it. */
function addOptional(shape: Record<string, z.ZodTypeAny>, name: string): void {
  if (!(name in shape)) shape[name] = fieldSchema(name).optional();
}

/** Builds the strict input schema of one operation from its path template. */
function schemaFor(operationId: string, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) shape[name] = fieldSchema(name);
  const hashAt = path.indexOf("#");
  if (hashAt >= 0) {
    for (const name of path.slice(hashAt + 1).split("&")) shape[name] = fieldSchema(name);
  }
  addOptional(shape, "clientToken");
  if (path.indexOf("{") < 0 || hashAt >= 0) {
    for (const name of PAGING) addOptional(shape, name);
  }
  for (const name of REQUIRED[operationId] ?? []) shape[name] = fieldSchema(name);
  return z.object(shape).strict();
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROWS.map((row) => {
  const { method, path, operationId } = rowParts(row);
  const inputSchema = schemaFor(operationId, path);
  return {
    name: operationId,
    description: `${method} ${path} on the Amazon FinSpace Data API (${operationId}), with a strict validated input schema.`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: FinSpaceDataClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      return target.call(operationId, parsed);
    },
  };
});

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
  if (tool === undefined) throw new Error(`Unknown MCP tool: ${name}`);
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

/** Generated camelCase method name of a tool, e.g. `GetUser` -> `getUser`. */
export function toolMethod(name: string): string {
  return rowName(name);
}
