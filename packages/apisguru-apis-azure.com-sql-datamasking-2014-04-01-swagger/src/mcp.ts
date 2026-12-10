import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DataMaskingPolicy,
  type DataMaskingRule,
  type DataMaskingRuleListResult,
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

/** Semantic MCP server exposing every operation of the data masking RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-datamasking-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}" +
  "/databases/{databaseName}/dataMaskingPolicies/{dataMaskingPolicyName}";
const RULES_PATH = `${POLICY_PATH}/rules`;
const RULE_PATH = `${RULES_PATH}/{dataMaskingRuleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2014-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z.string().min(1).describe("The name of the server");

const databaseNameSchema = z.string().min(1).describe("The name of the database");

const dataMaskingPolicyNameSchema = z.enum(["Default"]).describe("The name of the data masking policy");

const dataMaskingRuleNameSchema = z.string().min(1).describe("The name of the data masking rule");

const policyPathSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  databaseName: databaseNameSchema,
  dataMaskingPolicyName: dataMaskingPolicyNameSchema,
  apiVersion: apiVersionSchema,
};

const maskingStateSchema = z.enum(["Disabled", "Enabled"]);

const maskingFunctionSchema = z.enum(["Default", "CCN", "Email", "Number", "SSN", "Text"]);

const ruleStateSchema = z.enum(["Disabled", "Enabled"]);

const policyPropertiesSchema = z
  .object({
    applicationPrincipals: z.string().optional(),
    dataMaskingState: maskingStateSchema,
    exemptPrincipals: z.string().optional(),
    maskingLevel: z.string().optional(),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().optional(),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const rulePropertiesSchema = z
  .object({
    aliasName: z.string().optional(),
    columnName: z.string().optional(),
    id: z.string().optional(),
    maskingFunction: maskingFunctionSchema.optional(),
    numberFrom: z.string().optional(),
    numberTo: z.string().optional(),
    prefixSize: z.string().optional(),
    replacementString: z.string().optional(),
    ruleState: ruleStateSchema.optional(),
    schemaName: z.string().optional(),
    suffixSize: z.string().optional(),
    tableName: z.string().optional(),
  })
  .strict();

const ruleBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().optional(),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const policyGetSchema = z.object(policyPathSchema).strict();

const policyCreateOrUpdateSchema = z
  .object({ ...policyPathSchema, body: policyBodySchema })
  .strict();

const rulesListSchema = z.object(policyPathSchema).strict();

const ruleCreateOrUpdateSchema = z
  .object({ ...policyPathSchema, dataMaskingRuleName: dataMaskingRuleNameSchema, body: ruleBodySchema })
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

function pathParams(parsed: z.infer<typeof policyGetSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
  dataMaskingPolicyName: string;
  apiVersion: string | undefined;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serverName: parsed.serverName,
    databaseName: parsed.databaseName,
    dataMaskingPolicyName: parsed.dataMaskingPolicyName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "data_masking_policies_get",
      description: `Gets a database data masking policy from GET ${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "DataMaskingPolicies_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed): Promise<DataMaskingPolicy> =>
          client.dataMaskingPoliciesGet(pathParams(parsed))
        ),
    },
    {
      name: "data_masking_policies_create_or_update",
      description: `Creates or updates a database data masking policy from PUT ${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "DataMaskingPolicies_CreateOrUpdate",
      inputSchema: policyCreateOrUpdateSchema,
      handler: (input) =>
        run(policyCreateOrUpdateSchema, input, async (parsed): Promise<DataMaskingPolicy> =>
          client.dataMaskingPoliciesCreateOrUpdate({
            ...pathParams(parsed),
            body: parsed.body as DataMaskingPolicy,
          })
        ),
    },
    {
      name: "data_masking_rules_list_by_database",
      description: `Gets a list of database data masking rules from GET ${RULES_PATH}.`,
      method: "GET",
      path: RULES_PATH,
      operationId: "DataMaskingRules_ListByDatabase",
      inputSchema: rulesListSchema,
      handler: (input) =>
        run(rulesListSchema, input, async (parsed): Promise<DataMaskingRuleListResult> =>
          client.dataMaskingRulesListByDatabase(pathParams(parsed))
        ),
    },
    {
      name: "data_masking_rules_create_or_update",
      description: `Creates or updates a database data masking rule from PUT ${RULE_PATH}.`,
      method: "PUT",
      path: RULE_PATH,
      operationId: "DataMaskingRules_CreateOrUpdate",
      inputSchema: ruleCreateOrUpdateSchema,
      handler: (input) =>
        run(ruleCreateOrUpdateSchema, input, async (parsed): Promise<DataMaskingRule> =>
          client.dataMaskingRulesCreateOrUpdate({
            ...pathParams(parsed),
            dataMaskingRuleName: parsed.dataMaskingRuleName,
            body: parsed.body as DataMaskingRule,
          })
        ),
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
