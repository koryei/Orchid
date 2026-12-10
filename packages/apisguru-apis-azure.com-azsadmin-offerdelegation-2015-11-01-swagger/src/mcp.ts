import { z } from "zod";
import {
  OFFER_DELEGATIONS_PATH,
  OFFER_DELEGATION_PATH,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OfferDelegation,
  type OfferDelegationList,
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

/** Semantic MCP server exposing every operation of the offer delegation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-azsadmin-offerdelegation-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Subscription credentials which uniquely identify the Microsoft Azure subscription, " +
      "for example 20ff7fc3-e762-44dd-bd96-b71116dcdc23"
  );

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The resource group the resource is located under, for example RG");

const offerSchema = z.string().min(1).describe("Name of an offer, for example Default Offer");

const offerDelegationNameSchema = z
  .string()
  .min(1)
  .describe("Name of an offer delegation, for example testOfferDelegation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, defaults to 2015-11-01");

const offerDelegationPropertiesSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("Identifier of the subscription receiving the delegated offer")
      .optional(),
  })
  .strict();

const offerDelegationBodySchema = z
  .object({
    id: z.string().describe("URI of the resource").optional(),
    location: z.string().describe("Location of the resource").optional(),
    name: z.string().describe("Name of the resource").optional(),
    tags: z
      .record(z.string())
      .describe("List of key-value pairs")
      .optional(),
    type: z.string().describe("Type of resource").optional(),
    properties: offerDelegationPropertiesSchema.optional(),
  })
  .strict()
  .describe("Offer delegation payload");

const collectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    offer: offerSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    offer: offerSchema,
    offerDelegationName: offerDelegationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    offer: offerSchema,
    offerDelegationName: offerDelegationNameSchema,
    apiVersion: apiVersionSchema,
    body: offerDelegationBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined || data === null) {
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "offer_delegations_list",
      description: `Get the list of offer delegations via GET ${OFFER_DELEGATIONS_PATH}.`,
      method: "GET",
      path: OFFER_DELEGATIONS_PATH,
      operationId: "OfferDelegations_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, (parsed): Promise<OfferDelegationList> =>
          client.offerDelegationsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            offer: parsed.offer,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "offer_delegations_get",
      description: `Get the specified offer delegation via GET ${OFFER_DELEGATION_PATH}.`,
      method: "GET",
      path: OFFER_DELEGATION_PATH,
      operationId: "OfferDelegations_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, (parsed): Promise<OfferDelegation> =>
          client.offerDelegationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            offer: parsed.offer,
            offerDelegationName: parsed.offerDelegationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "offer_delegations_create_or_update",
      description: `Create or update the offer delegation via PUT ${OFFER_DELEGATION_PATH}.`,
      method: "PUT",
      path: OFFER_DELEGATION_PATH,
      operationId: "OfferDelegations_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<OfferDelegation> =>
          client.offerDelegationsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            offer: parsed.offer,
            offerDelegationName: parsed.offerDelegationName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "offer_delegations_delete",
      description: `Delete the specified offer delegation via DELETE ${OFFER_DELEGATION_PATH}.`,
      method: "DELETE",
      path: OFFER_DELEGATION_PATH,
      operationId: "OfferDelegations_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, (parsed): Promise<void> =>
          client.offerDelegationsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            offer: parsed.offer,
            offerDelegationName: parsed.offerDelegationName,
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

export type { ClientOptions };
