import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SecurityAssessmentMetadata,
  type SecurityAssessmentMetadataList,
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

/** Semantic MCP server exposing every operation of the assessment metadata API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-assessmentmetadata-2019-01-01-preview-swagger";
const SERVER_VERSION = "2019-01-01-preview";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const assessmentMetadataName = z
  .string()
  .min(1)
  .describe("The Assessment Key - unique key for the assessment type");

const assessmentMetadataProperties = z
  .object({
    assessmentType: z.enum(["BuiltIn", "CustomPolicy", "CustomerManaged"]),
    category: z.array(z.enum(["Compute", "Networking", "Data", "IdentityAndAccess", "IoT"])).optional(),
    description: z.string().optional(),
    displayName: z.string().min(1),
    implementationEffort: z.enum(["Low", "Moderate", "High"]).optional(),
    policyDefinitionId: z.string().optional(),
    preview: z.boolean().optional(),
    remediationDescription: z.string().optional(),
    severity: z.enum(["Low", "Medium", "High"]),
    threats: z
      .array(
        z.enum([
          "accountBreach",
          "dataExfiltration",
          "dataSpillage",
          "maliciousInsider",
          "elevationOfPrivilege",
          "threatResistance",
          "missingCoverage",
          "denialOfService",
        ])
      )
      .optional(),
    userImpact: z.enum(["Low", "Moderate", "High"]).optional(),
  })
  .strict();

const assessmentMetadata = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: assessmentMetadataProperties.optional(),
  })
  .strict();

const listGlobalSchema = z.object({}).strict();
const getGlobalSchema = z.object({ assessmentMetadataName }).strict();
const listSubscriptionSchema = z.object({ subscriptionId }).strict();
const keySubscriptionSchema = z.object({ subscriptionId, assessmentMetadataName }).strict();
const createSubscriptionSchema = z
  .object({ subscriptionId, assessmentMetadataName, body: assessmentMetadata })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "assessments_metadata_list",
      description:
        "Get metadata information on all assessment types from GET /providers/Microsoft.Security/assessmentMetadata.",
      method: "GET",
      path: "/providers/Microsoft.Security/assessmentMetadata",
      operationId: "AssessmentsMetadata_List",
      inputSchema: listGlobalSchema,
      handler: (input) =>
        run(listGlobalSchema, input, async (): Promise<SecurityAssessmentMetadataList> =>
          client.listAssessmentMetadata()
        ),
    },
    {
      name: "assessments_metadata_get",
      description:
        "Get metadata information on one assessment type from GET /providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}.",
      method: "GET",
      path: "/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
      operationId: "AssessmentsMetadata_Get",
      inputSchema: getGlobalSchema,
      handler: (input) =>
        run(getGlobalSchema, input, async (parsed): Promise<SecurityAssessmentMetadata> =>
          client.getAssessmentMetadata(parsed.assessmentMetadataName)
        ),
    },
    {
      name: "assessments_metadata_subscription_list",
      description:
        "Get metadata information on all assessment types in a specific subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata",
      operationId: "AssessmentsMetadataSubscription_List",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, async (parsed): Promise<SecurityAssessmentMetadataList> =>
          client.listAssessmentMetadataForSubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "assessments_metadata_subscription_delete",
      description:
        "Delete assessment metadata in a subscription, which also deletes every assessment of that type in the subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
      operationId: "AssessmentsMetadataSubscription_Delete",
      inputSchema: keySubscriptionSchema,
      handler: (input) =>
        run(keySubscriptionSchema, input, async (parsed): Promise<void> => {
          await client.deleteAssessmentMetadata(parsed.assessmentMetadataName, parsed.subscriptionId);
        }),
    },
    {
      name: "assessments_metadata_subscription_get",
      description: "Get metadata information on one assessment type in a specific subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
      operationId: "AssessmentsMetadataSubscription_Get",
      inputSchema: keySubscriptionSchema,
      handler: (input) =>
        run(keySubscriptionSchema, input, async (parsed): Promise<SecurityAssessmentMetadata> =>
          client.getAssessmentMetadataForSubscription(parsed.assessmentMetadataName, parsed.subscriptionId)
        ),
    },
    {
      name: "assessments_metadata_subscription_create",
      description: "Create or update assessment metadata in a specific subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}",
      operationId: "AssessmentsMetadataSubscription_Create",
      inputSchema: createSubscriptionSchema,
      handler: (input) =>
        run(
          createSubscriptionSchema,
          input,
          async (parsed): Promise<SecurityAssessmentMetadata> =>
            client.createAssessmentMetadata(
              parsed.assessmentMetadataName,
              parsed.body,
              parsed.subscriptionId
            )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
