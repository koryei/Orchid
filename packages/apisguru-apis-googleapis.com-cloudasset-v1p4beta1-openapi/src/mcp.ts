import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyzeIamPolicyResponse,
  type Operation,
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

/** Semantic MCP server exposing every operation of the Cloud Asset API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudasset-v1p4beta1-openapi";
const SERVER_VERSION = "0.0.1";

const ANALYZE_PATH = "/v1p4beta1/{parent}:analyzeIamPolicy";
const EXPORT_PATH = "/v1p4beta1/{parent}:exportIamPolicyAnalysis";

const parentSchema = z
  .string()
  .min(1)
  .describe(
    'Required. The relative name of the root asset, e.g. "projects/my-project", "folders/123" or "organizations/123".'
  );

const commonFields = {
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter."),
  key: z.string().min(1).optional().describe("API key query parameter."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentation."),
  quotaUser: z.string().min(1).optional().describe("Quota bucket for the call."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
};

const optionsSchema = z
  .object({
    analyzeServiceAccountImpersonation: z
      .boolean()
      .optional()
      .describe("Include analysis via service account impersonation (expensive)."),
    executionTimeout: z.string().min(1).optional().describe("Duration the executable has to complete."),
    expandGroups: z.boolean().optional().describe("Expand Google groups in the identities section."),
    expandResources: z.boolean().optional().describe("Expand resources lower in the hierarchy."),
    expandRoles: z.boolean().optional().describe("Expand roles to include their permissions."),
    outputGroupEdges: z.boolean().optional().describe("Output group identity edges."),
    outputResourceEdges: z.boolean().optional().describe("Output resource edges."),
  })
  .strict();

const analyzeIamPolicySchema = z
  .object({
    parent: parentSchema,
    permissions: z.array(z.string().min(1)).optional().describe("Optional. Permissions to appear in result."),
    roles: z.array(z.string().min(1)).optional().describe("Optional. Roles to appear in result."),
    identity: z
      .string()
      .min(1)
      .optional()
      .describe('Identity in IAM binding member form, e.g. "user:mike@example.com".'),
    fullResourceName: z
      .string()
      .min(1)
      .optional()
      .describe("Full resource name of the resource to analyze."),
    options: optionsSchema.optional().describe("Optional request options."),
    ...commonFields,
  })
  .strict();

const iamPolicyAnalysisQuerySchema = z
  .object({
    parent: z.string().min(1).optional().describe("The relative name of the root asset."),
    accessSelector: z
      .object({
        permissions: z.array(z.string().min(1)).optional(),
        roles: z.array(z.string().min(1)).optional(),
      })
      .strict()
      .optional(),
    identitySelector: z.object({ identity: z.string().min(1).optional() }).strict().optional(),
    resourceSelector: z.object({ fullResourceName: z.string().min(1).optional() }).strict().optional(),
  })
  .strict();

const exportBodySchema = z
  .object({
    analysisQuery: iamPolicyAnalysisQuerySchema.optional().describe("Required. The request query."),
    options: optionsSchema.optional().describe("Optional. The request options."),
    outputConfig: z
      .object({
        gcsDestination: z.object({ uri: z.string().min(1).optional() }).strict().optional(),
      })
      .strict()
      .optional()
      .describe("Required. Where the results will be output to."),
  })
  .strict();

const exportIamPolicyAnalysisSchema = z
  .object({
    parent: parentSchema,
    body: exportBodySchema.optional().describe("The ExportIamPolicyAnalysisRequest message."),
    ...commonFields,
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
      name: "analyze_iam_policy",
      description:
        "Analyzes IAM policies to answer which identities have what accesses on which resources, " +
        `from GET ${ANALYZE_PATH}.`,
      method: "GET",
      path: ANALYZE_PATH,
      operationId: "cloudasset.analyzeIamPolicy",
      inputSchema: analyzeIamPolicySchema,
      handler: (input) =>
        run(
          analyzeIamPolicySchema,
          input,
          async (parsed): Promise<AnalyzeIamPolicyResponse> =>
            client.analyzeIamPolicy({
              parent: parsed.parent,
              permissions: parsed.permissions,
              roles: parsed.roles,
              identity: parsed.identity,
              fullResourceName: parsed.fullResourceName,
              options: parsed.options,
              accessToken: parsed.accessToken,
              key: parsed.key,
              alt: parsed.alt,
              fields: parsed.fields,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              callback: parsed.callback,
            })
        ),
    },
    {
      name: "export_iam_policy_analysis",
      description:
        "Exports which identities have what accesses on which resources to a Cloud Storage destination, " +
        `as a long-running operation, from POST ${EXPORT_PATH}.`,
      method: "POST",
      path: EXPORT_PATH,
      operationId: "cloudasset.exportIamPolicyAnalysis",
      inputSchema: exportIamPolicyAnalysisSchema,
      handler: (input) =>
        run(
          exportIamPolicyAnalysisSchema,
          input,
          async (parsed): Promise<Operation> =>
            client.exportIamPolicyAnalysis({
              parent: parsed.parent,
              body: parsed.body,
              accessToken: parsed.accessToken,
              key: parsed.key,
              alt: parsed.alt,
              fields: parsed.fields,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              callback: parsed.callback,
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
