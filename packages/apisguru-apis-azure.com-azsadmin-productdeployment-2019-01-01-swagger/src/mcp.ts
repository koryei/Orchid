import { z } from "zod";
import {
  API_VERSION,
  ApiError,
  PRODUCT_DEPLOYMENT_PATH,
  PRODUCT_DEPLOYMENTS_PATH,
  ProductDeploymentClient,
  type ClientOptions,
  type ProductDeploymentResourceEntity,
  type ProductDeploymentsList,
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

/** Semantic MCP server exposing every operation of the Product Deployment provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-productdeployment-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionFields = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Azure subscription."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe(`Client API version, defaults to ${API_VERSION}`),
};

const productFields = {
  ...subscriptionFields,
  productId: z
    .string()
    .min(1)
    .describe("The product identifier, for example Microsoft.IotHubPreview."),
};

const listSchema = z.object(subscriptionFields).strict();
const productSchema = z.object(productFields).strict();

const bootstrapSchema = z
  .object({
    ...productFields,
    body: z
      .object({ version: z.string().optional().describe("Generic version object.") })
      .strict()
      .describe("Parameters for the bootstrap action."),
  })
  .strict();

const deploySchema = z
  .object({
    ...productFields,
    body: z
      .object({
        parameters: z
          .string()
          .optional()
          .describe("Deployment parameters, value in JToken."),
        version: z.string().optional().describe("Generic version object."),
      })
      .strict()
      .describe("Parameters for the deploy action."),
  })
  .strict();

const unlockSchema = z
  .object({
    ...productFields,
    body: z
      .object({
        duration: z
          .string()
          .optional()
          .describe("Duration in TimeSpan format for the lock."),
      })
      .strict()
      .describe("Parameters for the unlock action."),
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
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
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
export function createMcpTools(client: ProductDeploymentClient): readonly McpTool[] {
  return [
    {
      name: "product_deployments_list",
      description:
        "Lists the product deployments of an Azure subscription from " +
        `GET ${PRODUCT_DEPLOYMENTS_PATH}.`,
      method: "GET",
      path: PRODUCT_DEPLOYMENTS_PATH,
      operationId: "ProductDeployments_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<ProductDeploymentsList> =>
          client.list({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_deployments_get",
      description: `Gets one product deployment from GET ${PRODUCT_DEPLOYMENT_PATH}.`,
      method: "GET",
      path: PRODUCT_DEPLOYMENT_PATH,
      operationId: "ProductDeployments_Get",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, (parsed): Promise<ProductDeploymentResourceEntity> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_deployments_bootstrap",
      description: `Invokes the bootstrap action on a product deployment via POST ${PRODUCT_DEPLOYMENT_PATH}/bootstrap.`,
      method: "POST",
      path: `${PRODUCT_DEPLOYMENT_PATH}/bootstrap`,
      operationId: "ProductDeployments_BootStrap",
      inputSchema: bootstrapSchema,
      handler: (input) =>
        run(bootstrapSchema, input, (parsed): Promise<undefined> =>
          client.bootstrap({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "product_deployments_deploy",
      description: `Invokes the deploy action on a product via POST ${PRODUCT_DEPLOYMENT_PATH}/deploy.`,
      method: "POST",
      path: `${PRODUCT_DEPLOYMENT_PATH}/deploy`,
      operationId: "ProductDeployments_Deploy",
      inputSchema: deploySchema,
      handler: (input) =>
        run(deploySchema, input, (parsed): Promise<undefined> =>
          client.deploy({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "product_deployments_lock",
      description: `Locks the product subscription via POST ${PRODUCT_DEPLOYMENT_PATH}/lock.`,
      method: "POST",
      path: `${PRODUCT_DEPLOYMENT_PATH}/lock`,
      operationId: "ProductDeployments_Lock",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, (parsed): Promise<undefined> =>
          client.lock({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_deployments_remove",
      description: `Invokes the remove action on a product deployment via POST ${PRODUCT_DEPLOYMENT_PATH}/remove.`,
      method: "POST",
      path: `${PRODUCT_DEPLOYMENT_PATH}/remove`,
      operationId: "ProductDeployments_Remove",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, (parsed): Promise<undefined> =>
          client.remove({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_deployments_rotate_secrets",
      description: `Invokes the rotate secrets action on a product deployment via POST ${PRODUCT_DEPLOYMENT_PATH}/rotateSecrets.`,
      method: "POST",
      path: `${PRODUCT_DEPLOYMENT_PATH}/rotateSecrets`,
      operationId: "ProductDeployments_RotateSecrets",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, (parsed): Promise<undefined> =>
          client.rotateSecrets({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "product_deployments_unlock",
      description: `Unlocks the product subscription via POST ${PRODUCT_DEPLOYMENT_PATH}/unlock.`,
      method: "POST",
      path: `${PRODUCT_DEPLOYMENT_PATH}/unlock`,
      operationId: "ProductDeployments_Unlock",
      inputSchema: unlockSchema,
      handler: (input) =>
        run(unlockSchema, input, (parsed): Promise<undefined> =>
          client.unlock({
            subscriptionId: parsed.subscriptionId,
            productId: parsed.productId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProductDeploymentClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProductDeploymentClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProductDeploymentClient());

export type { ClientOptions };
