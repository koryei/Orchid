import { z } from "zod";
import {
  ApiError,
  ApplicationWhitelistingsClient,
  type AppWhitelistingGroup,
  type AppWhitelistingGroups,
  type AppWhitelistingPutGroupData,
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

/** Semantic MCP server exposing every operation of the applicationWhitelistings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-applicationwhitelistings-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Security/applicationWhitelistings";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}";

const subscriptionIdSchema = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "subscriptionId must be a GUID such as 3eeab341-f466-499c-a8be-85427e154baf"
  )
  .describe("Azure subscription ID");
const ascLocationSchema = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription, retrievable from Get locations");
const groupNameSchema = z.string().min(1).describe("Name of an application control VM/server group");

const configurationStatusSchema = z
  .enum(["Configured", "NotConfigured", "InProgress", "Failed", "NoStatus"])
  .describe("The configuration status of the VM/server group or machine or rule on the machine");

const enforcementModeSchema = z
  .enum(["Audit", "Enforce", "None"])
  .describe("The application control policy enforcement/protection mode of the VM/server group");

const fileTypeSchema = z
  .enum(["Exe", "Dll", "Msi", "Script", "Executable", "Unknown"])
  .describe("The type of the file (for Linux files - Executable is used)");

const recommendationActionSchema = z
  .enum(["Recommended", "Add", "Remove"])
  .describe("The recommendation action of the VM/server or rule");

const recommendationTypeSchema = z
  .enum(["File", "FileHash", "PublisherSignature", "ProductSignature", "BinarySignature", "VersionAndAboveSignature"])
  .describe("The type of the rule to be allowed");

const publisherInfoSchema = z
  .object({
    binaryName: z.string().optional().describe("The OriginalName field taken from the file's version resource"),
    productName: z.string().optional().describe("The product name taken from the file's version resource"),
    publisherName: z.string().optional().describe("The Subject field of the x.509 certificate used to sign the code"),
    version: z.string().optional().describe("The binary file version taken from the file's version resource"),
  })
  .strict();

const userRecommendationSchema = z
  .object({
    recommendationAction: recommendationActionSchema.optional(),
    username: z.string().optional().describe("The username recommended to be allowed for a certain rule"),
  })
  .strict();

const pathRecommendationSchema = z
  .object({
    action: recommendationActionSchema.optional(),
    common: z.boolean().optional().describe("Whether the path is commonly run on the machine"),
    configurationStatus: configurationStatusSchema.optional(),
    fileType: fileTypeSchema.optional(),
    path: z.string().optional().describe("The full path to whitelist"),
    publisherInfo: publisherInfoSchema.optional(),
    type: recommendationTypeSchema.optional(),
    userSids: z.array(z.string()).optional().describe("Security identifiers of the users"),
    usernames: z.array(userRecommendationSchema).optional(),
  })
  .strict();

const protectionModeSchema = z
  .object({
    exe: enforcementModeSchema.optional(),
    executable: enforcementModeSchema.optional(),
    msi: enforcementModeSchema.optional(),
    script: enforcementModeSchema.optional(),
  })
  .strict();

const vmRecommendationSchema = z
  .object({
    configurationStatus: configurationStatusSchema.optional(),
    recommendationAction: recommendationActionSchema.optional(),
    resourceId: z.string().optional().describe("The full azure resource id of the machine"),
  })
  .strict();

const putGroupDataSchema: z.ZodType<AppWhitelistingPutGroupData> = z
  .object({
    enforcementMode: enforcementModeSchema.optional(),
    pathRecommendations: z.array(pathRecommendationSchema).optional(),
    protectionMode: protectionModeSchema.optional(),
    vmRecommendations: z.array(vmRecommendationSchema).optional(),
  })
  .strict();

const listGroupsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    includePathRecommendations: z.boolean().optional().describe("Include the policy rules"),
    summary: z.boolean().optional().describe("Return output in a summarized form"),
  })
  .strict();

const groupKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    groupName: groupNameSchema,
  })
  .strict();

const putGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    groupName: groupNameSchema,
    body: putGroupDataSchema.describe("The updated VM/server group data"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApplicationWhitelistingsClient): readonly McpTool[] {
  return [
    {
      name: "adaptive_application_controls_list",
      description: "Gets a list of application control VM/server groups for the subscription.",
      method: "GET",
      path: LIST_PATH,
      operationId: "AdaptiveApplicationControls_List",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(
          listGroupsSchema,
          input,
          async (parsed): Promise<AppWhitelistingGroups> =>
            client.listGroups(parsed.subscriptionId, {
              includePathRecommendations: parsed.includePathRecommendations,
              summary: parsed.summary,
            })
        ),
    },
    {
      name: "adaptive_application_controls_get",
      description: "Gets an application control VM/server group.",
      method: "GET",
      path: GROUP_PATH,
      operationId: "AdaptiveApplicationControls_Get",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(
          groupKeySchema,
          input,
          async (parsed): Promise<AppWhitelistingGroup> =>
            client.getGroup(parsed.subscriptionId, parsed.ascLocation, parsed.groupName)
        ),
    },
    {
      name: "adaptive_application_controls_put",
      description: "Update an application control VM/server group.",
      method: "PUT",
      path: GROUP_PATH,
      operationId: "AdaptiveApplicationControls_Put",
      inputSchema: putGroupSchema,
      handler: (input) =>
        run(
          putGroupSchema,
          input,
          async (parsed): Promise<AppWhitelistingGroup> =>
            client.putGroup(parsed.subscriptionId, parsed.ascLocation, parsed.groupName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApplicationWhitelistingsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApplicationWhitelistingsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApplicationWhitelistingsClient());
