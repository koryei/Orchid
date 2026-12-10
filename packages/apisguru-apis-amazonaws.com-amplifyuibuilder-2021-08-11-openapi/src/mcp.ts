/**
 * Semantic MCP server for the AWS Amplify UI Builder API (2021-08-11).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { AmplifyUiBuilderClient } from "./client";

const appIdSchema = z.string().min(1).describe("The unique ID of the Amplify app.");
const codegenAppIdSchema = z
  .string()
  .min(1)
  .max(20)
  .regex(/^d[a-z0-9]+$/)
  .describe("The unique ID of the Amplify app, matching d[a-z0-9]+.");
const environmentNameSchema = z
  .string()
  .min(1)
  .describe("The name of the backend environment that is part of the Amplify app.");
const idSchema = z.string().min(1).describe("The unique ID of the resource.");
const featureNameSchema = z.string().min(1).describe("The name of the feature associated with the metadata.");
const providerSchema = z.enum(["figma"]).describe("The third-party provider; the only valid value is figma.");
const clientTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The idempotency token for the request.");
const nextTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The token to request the next page of results.");
const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The maximum number of items to retrieve, between 1 and 100.");
const jsonObjectSchema = z.record(z.unknown());

const componentBodySchema = z
  .object({ componentToCreate: jsonObjectSchema.describe("Represents the configuration of the component to create.") })
  .describe("The request body for creating a component.");
const formBodySchema = z
  .object({ formToCreate: jsonObjectSchema.describe("Represents the configuration of the form to create.") })
  .describe("The request body for creating a form.");
const themeBodySchema = z
  .object({ themeToCreate: jsonObjectSchema.describe("Represents the configuration of the theme to create.") })
  .describe("The request body for creating a theme.");
const updatedComponentBodySchema = z
  .object({ updatedComponent: jsonObjectSchema.describe("The configuration of the updated component.") })
  .describe("The request body for updating a component.");
const updatedFormBodySchema = z
  .object({ updatedForm: jsonObjectSchema.describe("The configuration of the updated form.") })
  .describe("The request body for updating a form.");
const updatedThemeBodySchema = z
  .object({ updatedTheme: jsonObjectSchema.describe("The configuration of the updated theme.") })
  .describe("The request body for updating a theme.");
const exchangeTokenBodySchema = z
  .object({ request: jsonObjectSchema.describe("Describes the configuration of the token exchange request.") })
  .describe("The request body for exchanging an access code for a token.");
const refreshTokenBodySchema = z
  .object({ refreshTokenBody: jsonObjectSchema.describe("Information about the refresh token request.") })
  .describe("The request body for refreshing a token.");
const codegenJobBodySchema = z
  .object({ codegenJobToCreate: jsonObjectSchema.describe("The code generation job resource configuration.") })
  .describe("The request body for starting a code generation job.");
const metadataFlagBodySchema = z
  .object({ newValue: z.string().optional().describe("The new information to store.") })
  .describe("The metadata information to store.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AmplifyUiBuilderClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AmplifyUiBuilderClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: AmplifyUiBuilderClient) => Promise<unknown>;
}

let sharedClient: AmplifyUiBuilderClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AmplifyUiBuilderClient {
  if (sharedClient === null) {
    sharedClient = new AmplifyUiBuilderClient();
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
    handler: (input: unknown, client?: AmplifyUiBuilderClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.run(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateComponent",
    description: "Creates a new component for an Amplify app.",
    method: "POST",
    path: "/app/{appId}/environment/{environmentName}/components",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      clientToken: clientTokenSchema,
      body: componentBodySchema,
    }),
    run: (input, client) => client.createComponent(input, input.body),
  }),
  defineTool({
    name: "ListComponents",
    description: "Retrieves a list of components for a specified Amplify app and backend environment.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/components",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    run: (input, client) => client.listComponents(input),
  }),
  defineTool({
    name: "CreateForm",
    description: "Creates a new form for an Amplify app.",
    method: "POST",
    path: "/app/{appId}/environment/{environmentName}/forms",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      clientToken: clientTokenSchema,
      body: formBodySchema,
    }),
    run: (input, client) => client.createForm(input, input.body),
  }),
  defineTool({
    name: "ListForms",
    description: "Retrieves a list of forms for a specified Amplify app and backend environment.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/forms",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    run: (input, client) => client.listForms(input),
  }),
  defineTool({
    name: "CreateTheme",
    description: "Creates a theme to apply to the components in an Amplify app.",
    method: "POST",
    path: "/app/{appId}/environment/{environmentName}/themes",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      clientToken: clientTokenSchema,
      body: themeBodySchema,
    }),
    run: (input, client) => client.createTheme(input, input.body),
  }),
  defineTool({
    name: "ListThemes",
    description: "Retrieves a list of themes for a specified Amplify app and backend environment.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/themes",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    run: (input, client) => client.listThemes(input),
  }),
  defineTool({
    name: "DeleteComponent",
    description: "Deletes a component from an Amplify app.",
    method: "DELETE",
    path: "/app/{appId}/environment/{environmentName}/components/{id}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema, id: idSchema }),
    run: (input, client) => client.deleteComponent(input),
  }),
  defineTool({
    name: "GetComponent",
    description: "Returns an existing component for an Amplify app.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/components/{id}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema, id: idSchema }),
    run: (input, client) => client.getComponent(input),
  }),
  defineTool({
    name: "UpdateComponent",
    description: "Updates an existing component.",
    method: "PATCH",
    path: "/app/{appId}/environment/{environmentName}/components/{id}",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      id: idSchema,
      clientToken: clientTokenSchema,
      body: updatedComponentBodySchema,
    }),
    run: (input, client) => client.updateComponent(input, input.body),
  }),
  defineTool({
    name: "DeleteForm",
    description: "Deletes a form from an Amplify app.",
    method: "DELETE",
    path: "/app/{appId}/environment/{environmentName}/forms/{id}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema, id: idSchema }),
    run: (input, client) => client.deleteForm(input),
  }),
  defineTool({
    name: "GetForm",
    description: "Returns an existing form for an Amplify app.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/forms/{id}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema, id: idSchema }),
    run: (input, client) => client.getForm(input),
  }),
  defineTool({
    name: "UpdateForm",
    description: "Updates an existing form.",
    method: "PATCH",
    path: "/app/{appId}/environment/{environmentName}/forms/{id}",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      id: idSchema,
      clientToken: clientTokenSchema,
      body: updatedFormBodySchema,
    }),
    run: (input, client) => client.updateForm(input, input.body),
  }),
  defineTool({
    name: "DeleteTheme",
    description: "Deletes a theme from an Amplify app.",
    method: "DELETE",
    path: "/app/{appId}/environment/{environmentName}/themes/{id}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema, id: idSchema }),
    run: (input, client) => client.deleteTheme(input),
  }),
  defineTool({
    name: "GetTheme",
    description: "Returns an existing theme for an Amplify app.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/themes/{id}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema, id: idSchema }),
    run: (input, client) => client.getTheme(input),
  }),
  defineTool({
    name: "UpdateTheme",
    description: "Updates an existing theme.",
    method: "PATCH",
    path: "/app/{appId}/environment/{environmentName}/themes/{id}",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      id: idSchema,
      clientToken: clientTokenSchema,
      body: updatedThemeBodySchema,
    }),
    run: (input, client) => client.updateTheme(input, input.body),
  }),
  defineTool({
    name: "ExchangeCodeForToken",
    description: "Exchanges an access code for a token.",
    method: "POST",
    path: "/tokens/{provider}",
    inputSchema: z.object({ provider: providerSchema, body: exchangeTokenBodySchema }),
    run: (input, client) => client.exchangeCodeForToken(input, input.body),
  }),
  defineTool({
    name: "ExportComponents",
    description: "Exports component configurations to code that is ready to integrate into an Amplify app.",
    method: "GET",
    path: "/export/app/{appId}/environment/{environmentName}/components",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.exportComponents(input),
  }),
  defineTool({
    name: "ExportForms",
    description: "Exports form configurations to code that is ready to integrate into an Amplify app.",
    method: "GET",
    path: "/export/app/{appId}/environment/{environmentName}/forms",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.exportForms(input),
  }),
  defineTool({
    name: "ExportThemes",
    description: "Exports theme configurations to code that is ready to integrate into an Amplify app.",
    method: "GET",
    path: "/export/app/{appId}/environment/{environmentName}/themes",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      nextToken: nextTokenSchema,
    }),
    run: (input, client) => client.exportThemes(input),
  }),
  defineTool({
    name: "GetCodegenJob",
    description: "Returns an existing code generation job.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/codegen-jobs/{id}",
    inputSchema: z.object({
      appId: codegenAppIdSchema,
      environmentName: environmentNameSchema,
      id: idSchema,
    }),
    run: (input, client) => client.getCodegenJob(input),
  }),
  defineTool({
    name: "GetMetadata",
    description: "Returns existing metadata for an Amplify app.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/metadata",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema }),
    run: (input, client) => client.getMetadata(input),
  }),
  defineTool({
    name: "ListCodegenJobs",
    description: "Retrieves a list of code generation jobs for a specified Amplify app and backend environment.",
    method: "GET",
    path: "/app/{appId}/environment/{environmentName}/codegen-jobs",
    inputSchema: z.object({
      appId: codegenAppIdSchema,
      environmentName: environmentNameSchema,
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    run: (input, client) => client.listCodegenJobs(input),
  }),
  defineTool({
    name: "StartCodegenJob",
    description: "Starts a code generation job for a specified Amplify app and backend environment.",
    method: "POST",
    path: "/app/{appId}/environment/{environmentName}/codegen-jobs",
    inputSchema: z.object({
      appId: codegenAppIdSchema,
      environmentName: environmentNameSchema,
      clientToken: clientTokenSchema,
      body: codegenJobBodySchema,
    }),
    run: (input, client) => client.startCodegenJob(input, input.body),
  }),
  defineTool({
    name: "PutMetadataFlag",
    description: "Stores the metadata information about a feature on a form.",
    method: "PUT",
    path: "/app/{appId}/environment/{environmentName}/metadata/features/{featureName}",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      featureName: featureNameSchema,
      body: metadataFlagBodySchema,
    }),
    run: (input, client) => client.putMetadataFlag(input, input.body),
  }),
  defineTool({
    name: "RefreshToken",
    description: "Refreshes a previously issued access token that might have expired.",
    method: "POST",
    path: "/tokens/{provider}/refresh",
    inputSchema: z.object({ provider: providerSchema, body: refreshTokenBodySchema }),
    run: (input, client) => client.refreshToken(input, input.body),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  client?: AmplifyUiBuilderClient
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
