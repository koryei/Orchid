import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActivationKeyResult,
  type ClientOptions,
  type Registration,
  type RegistrationList,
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

/** Semantic MCP server exposing every operation of the registration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azurestack-registration-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations";
const ITEM_PATH = `${COLLECTION_PATH}/{registrationName}`;
const ACTIVATION_KEY_PATH = `${ITEM_PATH}/getactivationkey`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupSchema = z.string().min(1).describe("Name of the resource group");

const registrationNameSchema = z.string().min(1).describe("Name of the Azure Stack registration");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2017-06-01");

const collectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroup: resourceGroupSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroup: resourceGroupSchema,
    registrationName: registrationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const registrationParameterSchema = z
  .object({
    location: z.literal("global").optional().describe("Location of the resource"),
    properties: z
      .object({
        registrationToken: z.string().min(1).describe("The token identifying registered Azure Stack"),
      })
      .strict()
      .describe("Properties of the Azure Stack registration resource"),
  })
  .strict();

const bodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroup: resourceGroupSchema,
    registrationName: registrationNameSchema,
    body: registrationParameterSchema.describe("Registration token payload"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "registrations_list",
      description: "Returns a list of all Azure Stack registrations (GET registrations).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Registrations_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<RegistrationList> => client.registrationsList(parsed)),
    },
    {
      name: "registrations_get",
      description: "Returns the properties of an Azure Stack registration (GET registrations/{registrationName}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "Registrations_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<Registration> => client.registrationsGet(parsed)),
    },
    {
      name: "registrations_delete",
      description: "Deletes the requested Azure Stack registration (DELETE registrations/{registrationName}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Registrations_Delete",
      inputSchema: itemSchema,
      handler: (input) => run(itemSchema, input, async (parsed): Promise<void> => client.registrationsDelete(parsed)),
    },
    {
      name: "registrations_update",
      description: "Patches an Azure Stack registration (PATCH registrations/{registrationName}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "Registrations_Update",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed): Promise<Registration> => client.registrationsUpdate(parsed)),
    },
    {
      name: "registrations_create_or_update",
      description: "Creates or updates an Azure Stack registration (PUT registrations/{registrationName}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Registrations_CreateOrUpdate",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed): Promise<Registration> => client.registrationsCreateOrUpdate(parsed)),
    },
    {
      name: "registrations_get_activation_key",
      description:
        "Returns the Azure Stack activation key (POST registrations/{registrationName}/getactivationkey).",
      method: "POST",
      path: ACTIVATION_KEY_PATH,
      operationId: "Registrations_GetActivationKey",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<ActivationKeyResult> => client.registrationsGetActivationKey(parsed)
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
