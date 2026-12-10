import { z } from "zod";
import {
  API_VERSION,
  ApiError,
  ProductSecretClient,
  PRODUCT_PACKAGES_SECRETS_PATH,
  PRODUCT_SECRET_IMPORT_PATH,
  PRODUCT_SECRET_PATH,
  PRODUCT_SECRET_VALIDATE_PATH,
  type ClientOptions,
  type ProductSecret,
  type ProductSecretsList,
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

/** Semantic MCP server exposing every operation of the Product Secret provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-productsecret-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe(`Client API version, defaults to ${API_VERSION}`);

const basePathSchema = z.object({
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Azure subscription."),
  productId: z.string().min(1).describe("The product identifier."),
  apiVersion: apiVersionSchema,
});

const listSchema = basePathSchema.strict();

const secretPathSchema = basePathSchema
  .extend({
    secretName: z.string().min(1).describe("The secret name."),
  })
  .strict();

const secretParametersSchema = z
  .object({
    password: z.string().optional().describe("The password as a secure string."),
    pfxFileName: z.string().optional().describe("The pfx certificate file location."),
    pfxPassword: z.string().optional().describe("The pfx certificate file password."),
    secretValue: z.string().optional().describe("The secret value in a secure string format."),
    symmetricKey: z.string().optional().describe("The symmetric key as a secure string."),
  })
  .strict();

const secretActionSchema = secretPathSchema
  .extend({
    secretParameters: secretParametersSchema.describe(
      "The parameters required for creating/updating a product secret."
    ),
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ProductSecretClient): readonly McpTool[] {
  return [
    {
      name: "product_secrets_list",
      description:
        "Returns an array of product secrets for a product package from " +
        `GET ${PRODUCT_PACKAGES_SECRETS_PATH}.`,
      method: "GET",
      path: PRODUCT_PACKAGES_SECRETS_PATH,
      operationId: "ProductSecrets_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<ProductSecretsList> =>
          client.productSecretsList({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_secrets_get",
      description: `Retrieves the specific product secret details from GET ${PRODUCT_SECRET_PATH}.`,
      method: "GET",
      path: PRODUCT_SECRET_PATH,
      operationId: "ProductSecrets_Get",
      inputSchema: secretPathSchema,
      handler: (input) =>
        run(secretPathSchema, input, (parsed): Promise<ProductSecret> =>
          client.productSecretsGet({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            secretName: parsed.secretName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_secrets_import",
      description: `Imports a product secret via POST ${PRODUCT_SECRET_IMPORT_PATH}.`,
      method: "POST",
      path: PRODUCT_SECRET_IMPORT_PATH,
      operationId: "ProductSecrets_Import",
      inputSchema: secretActionSchema,
      handler: (input) =>
        run(secretActionSchema, input, (parsed): Promise<void> =>
          client.productSecretsImport(
            {
              subscriptionId: parsed.subscriptionId,
              productId: parsed.productId,
              secretName: parsed.secretName,
              apiVersion: parsed.apiVersion,
            },
            parsed.secretParameters
          )
        ),
    },
    {
      name: "product_secrets_validate",
      description: `Validates a product secret via POST ${PRODUCT_SECRET_VALIDATE_PATH}.`,
      method: "POST",
      path: PRODUCT_SECRET_VALIDATE_PATH,
      operationId: "ProductSecrets_Validate",
      inputSchema: secretActionSchema,
      handler: (input) =>
        run(secretActionSchema, input, (parsed): Promise<void> =>
          client.productSecretsValidate(
            {
              subscriptionId: parsed.subscriptionId,
              productId: parsed.productId,
              secretName: parsed.secretName,
              apiVersion: parsed.apiVersion,
            },
            parsed.secretParameters
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProductSecretClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProductSecretClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProductSecretClient());

export type { ClientOptions };
