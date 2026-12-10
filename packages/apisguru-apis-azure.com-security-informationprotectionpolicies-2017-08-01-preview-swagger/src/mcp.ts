import { z } from "zod";
import {
  InformationProtectionPoliciesClient,
  ApiError,
  type InformationProtectionPolicy,
  type InformationProtectionPolicyList,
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

/** Semantic MCP server exposing every operation of the information protection policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-security-informationprotectionpolicies-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Scope of the query, can be subscription (/subscriptions/<id>) or management group (/providers/Microsoft.Management/managementGroups/<name>)."
  );

const policyNameSchema = z
  .string()
  .min(1)
  .describe("Name of the information protection policy.");

const keywordSchema = z
  .object({
    canBeNumeric: z
      .boolean()
      .optional()
      .describe("Indicates whether the keyword can be applied on numeric types or not."),
    custom: z.boolean().optional().describe("Indicates whether the keyword is custom or not."),
    excluded: z.boolean().optional().describe("Indicates whether the keyword is excluded or not."),
    pattern: z.string().optional().describe("The keyword pattern."),
  })
  .strict();

const informationTypeSchema = z
  .object({
    custom: z.boolean().optional().describe("Indicates whether the information type is custom or not."),
    displayName: z.string().optional().describe("The name of the information type."),
    enabled: z.boolean().optional().describe("Indicates whether the information type is enabled or not."),
    keywords: z
      .array(keywordSchema)
      .optional()
      .describe("The information type keywords."),
    order: z.number().optional().describe("The order of the information type."),
    recommendedLabelId: z
      .string()
      .optional()
      .describe("The recommended label id to be associated with this information type."),
  })
  .strict();

const sensitivityLabelSchema = z
  .object({
    displayName: z.string().optional().describe("The name of the sensitivity label."),
    enabled: z.boolean().optional().describe("Indicates whether the label is enabled or not."),
    order: z.number().optional().describe("The order of the sensitivity label."),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    informationTypes: z
      .record(informationTypeSchema)
      .optional()
      .describe("The sensitivity information types."),
    labels: z.record(sensitivityLabelSchema).optional().describe("Dictionary of sensitivity labels."),
    lastModifiedUtc: z
      .string()
      .optional()
      .describe("Describes the last UTC time the policy was modified."),
  })
  .strict();

const policySchema: z.ZodType<InformationProtectionPolicy> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: policyPropertiesSchema.optional().describe("The policy properties."),
  })
  .strict();

const listSchema = z.object({ scope: scopeSchema }).strict();

const getSchema = z
  .object({
    scope: scopeSchema,
    informationProtectionPolicyName: policyNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    scope: scopeSchema,
    informationProtectionPolicyName: policyNameSchema,
    body: policySchema.describe("The information protection policy to create or update."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: InformationProtectionPoliciesClient): readonly McpTool[] {
  return [
    {
      name: "information_protection_policies_list",
      description:
        "Information protection policies of a specific management group or subscription.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies",
      operationId: "InformationProtectionPolicies_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<InformationProtectionPolicyList> => client.list(parsed.scope)
        ),
    },
    {
      name: "information_protection_policies_get",
      description: "Details of the information protection policy.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      operationId: "InformationProtectionPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<InformationProtectionPolicy> =>
            client.get(parsed.scope, parsed.informationProtectionPolicyName)
        ),
    },
    {
      name: "information_protection_policies_create_or_update",
      description: "Create or update an information protection policy.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      operationId: "InformationProtectionPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<InformationProtectionPolicy> =>
            client.createOrUpdate(
              parsed.scope,
              parsed.informationProtectionPolicyName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: InformationProtectionPoliciesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new InformationProtectionPoliciesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new InformationProtectionPoliciesClient());
