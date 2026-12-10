import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Assignment,
  type AssignmentList,
  type WhoIsBlueprintContract,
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

/** Semantic MCP server exposing every operation of the Blueprints assignment API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-blueprint-blueprintassignment-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH = "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments";
const ASSIGNMENT_PATH = `${COLLECTION_PATH}/{assignmentName}`;
const WHO_IS_BLUEPRINT_PATH = `${ASSIGNMENT_PATH}/WhoIsBlueprint`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-11-01-preview");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the resource. Valid scopes are: management group " +
      "(format: '/providers/Microsoft.Management/managementGroups/{managementGroup}'), " +
      "subscription (format: '/subscriptions/{subscriptionId}')."
  );

const assignmentNameSchema = z.string().min(1).describe("Name of the blueprint assignment.");

const collectionParamsSchema = z
  .object({
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentParamsSchema = z
  .object({
    scope: scopeSchema,
    assignmentName: assignmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const keyVaultReferenceSchema = z
  .object({ id: z.string().min(1).describe("Azure resource ID of the Key Vault.") })
  .strict();

const parameterValueSchema = z
  .object({
    reference: z
      .object({
        keyVault: keyVaultReferenceSchema,
        secretName: z.string().min(1),
        secretVersion: z.string().optional(),
      })
      .strict()
      .optional(),
    value: z.unknown().optional(),
  })
  .strict();

const managedServiceIdentitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["None", "SystemAssigned", "UserAssigned"]),
    userAssignedIdentities: z
      .record(
        z
          .object({ clientId: z.string().optional(), principalId: z.string().optional() })
          .strict()
      )
      .optional(),
  })
  .strict();

const assignmentPropertiesSchema = z
  .object({
    description: z.string().max(500).optional(),
    displayName: z.string().max(256).optional(),
    blueprintId: z.string().optional(),
    locks: z
      .object({
        excludedPrincipals: z.array(z.string()).optional(),
        mode: z.enum(["None", "AllResourcesReadOnly", "AllResourcesDoNotDelete"]).optional(),
      })
      .strict()
      .optional(),
    parameters: z.record(parameterValueSchema),
    provisioningState: z
      .enum([
        "creating",
        "validating",
        "waiting",
        "deploying",
        "cancelling",
        "locking",
        "succeeded",
        "failed",
        "canceled",
        "deleting",
      ])
      .optional(),
    resourceGroups: z.record(
      z
        .object({
          location: z.string().optional(),
          name: z.string().min(1).max(90).optional(),
        })
        .strict()
    ),
    status: z
      .object({
        lastModified: z.string().optional(),
        timeCreated: z.string().optional(),
        managedResources: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const assignmentSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("The location of this blueprint assignment."),
    identity: managedServiceIdentitySchema,
    properties: assignmentPropertiesSchema,
  })
  .strict();

const createOrUpdateSchema = assignmentParamsSchema
  .extend({ body: assignmentSchema })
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
      name: "assignments_list",
      description:
        "Lists blueprint assignments within a subscription from GET " + `${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Assignments_List",
      inputSchema: collectionParamsSchema,
      handler: (input) =>
        run(collectionParamsSchema, input, async (parsed): Promise<AssignmentList> =>
          client.assignmentsList({ scope: parsed.scope, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "assignments_get",
      description: "Gets a blueprint assignment from GET " + `${ASSIGNMENT_PATH}.`,
      method: "GET",
      path: ASSIGNMENT_PATH,
      operationId: "Assignments_Get",
      inputSchema: assignmentParamsSchema,
      handler: (input) =>
        run(assignmentParamsSchema, input, async (parsed): Promise<Assignment> =>
          client.assignmentsGet({
            scope: parsed.scope,
            assignmentName: parsed.assignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "assignments_create_or_update",
      description: "Creates or updates a blueprint assignment from PUT " + `${ASSIGNMENT_PATH}.`,
      method: "PUT",
      path: ASSIGNMENT_PATH,
      operationId: "Assignments_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Assignment> =>
          client.assignmentsCreateOrUpdate({
            scope: parsed.scope,
            assignmentName: parsed.assignmentName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "assignments_delete",
      description: "Deletes a blueprint assignment from DELETE " + `${ASSIGNMENT_PATH}.`,
      method: "DELETE",
      path: ASSIGNMENT_PATH,
      operationId: "Assignments_Delete",
      inputSchema: assignmentParamsSchema,
      handler: (input) =>
        run(assignmentParamsSchema, input, async (parsed): Promise<Assignment | undefined> =>
          client.assignmentsDelete({
            scope: parsed.scope,
            assignmentName: parsed.assignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "assignments_who_is_blueprint",
      description:
        "Gets the Blueprints service principal objectId from POST " + `${WHO_IS_BLUEPRINT_PATH}.`,
      method: "POST",
      path: WHO_IS_BLUEPRINT_PATH,
      operationId: "Assignments_WhoIsBlueprint",
      inputSchema: assignmentParamsSchema,
      handler: (input) =>
        run(assignmentParamsSchema, input, async (parsed): Promise<WhoIsBlueprintContract> =>
          client.assignmentsWhoIsBlueprint({
            scope: parsed.scope,
            assignmentName: parsed.assignmentName,
            apiVersion: parsed.apiVersion,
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
