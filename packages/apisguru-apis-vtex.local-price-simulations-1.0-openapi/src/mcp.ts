/**
 * Semantic MCP server for the VTEX Price Simulations API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PriceSimulationsClient,
  type ClientOptions,
  type CustomPricesSchema,
  type PriceAssociation,
} from "./client.js";

const priceAssociationIdSchema = z
  .number()
  .int()
  .describe("Price association unique identifier.");

const pricetableSchema = z
  .string()
  .min(1)
  .describe("Name of the price table associated with the scenario.");

const orderTypeSchema = z.string().min(1).describe("Order type of the shopping scenario.");

const stateSchema = z.string().min(1).describe("Delivery location of the shopping scenario.");

const emailSchema = z.string().min(1).describe("User's e-mail.");

const customPriceFieldSchema = z
  .object({
    name: z.string().min(1).describe("Criteria name, for example orderType or state."),
    type: z.string().min(1).describe("Criteria type, for example string."),
  })
  .strict();

const customPricesSchemaSchema = z
  .object({
    fields: z
      .array(customPriceFieldSchema)
      .describe("Order Configuration criteria used to build the shopping scenario."),
    useEmail: z
      .boolean()
      .optional()
      .describe("Whether the custom price should use the user's e-mail to validate it."),
  })
  .strict();

const sessionKeysValueSchema = z
  .string()
  .min(1)
  .describe('Serialized JSON object containing every schema criterion, for example {"state":"ES","orderType":"res"}.');

/** Body input for POST /_v/custom-prices/rules. */
export const createPriceAssociationInput = z
  .object({
    pricetable: pricetableSchema,
    orderType: orderTypeSchema.optional(),
    state: stateSchema.optional(),
    email: emailSchema.optional(),
  })
  .strict();

/** Path input for GET and DELETE /_v/custom-prices/rules/{priceAssociationId}. */
export const priceAssociationIdInput = z
  .object({
    priceAssociationId: priceAssociationIdSchema,
  })
  .strict();

/** Path and body input for PUT /_v/custom-prices/rules/{priceAssociationId}. */
export const updatePriceAssociationInput = z
  .object({
    priceAssociationId: priceAssociationIdSchema,
    orderType: orderTypeSchema,
    pricetable: pricetableSchema,
    state: stateSchema,
  })
  .strict();

/** Body input for POST /_v/custom-prices/session/schema. */
export const customPricesSchemaInput = customPricesSchemaSchema;

/** Body input for POST /sessions/. */
export const updateOrderConfigurationInput = z
  .object({
    public: z
      .object({
        customSessionKeys: z
          .object({
            value: sessionKeysValueSchema,
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

/** Input of GET /_v/custom-prices/session/schema, which takes no parameters. */
export const emptyInput = z.object({}).strict();

export type CreatePriceAssociationInput = z.infer<typeof createPriceAssociationInput>;
export type PriceAssociationIdInput = z.infer<typeof priceAssociationIdInput>;
export type UpdatePriceAssociationInput = z.infer<typeof updatePriceAssociationInput>;
export type CustomPricesSchemaInput = z.infer<typeof customPricesSchemaInput>;
export type UpdateOrderConfigurationInput = z.infer<typeof updateOrderConfigurationInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: PriceSimulationsClient): readonly McpTool[] {
  return [
    {
      name: "create_price_association",
      description:
        "Create a price association binding a shopping scenario (order type, delivery state, e-mail) to a price table.",
      method: "POST",
      path: "/_v/custom-prices/rules",
      operationId: "createPriceAssociation",
      inputSchema: createPriceAssociationInput,
      handler: async (input: unknown): Promise<PriceAssociation> =>
        client.createPriceAssociation(createPriceAssociationInput.parse(input)),
    },
    {
      name: "delete_price_association",
      description: "Disassociate a price association from a shopping scenario by its unique identifier.",
      method: "DELETE",
      path: "/_v/custom-prices/rules/{priceAssociationId}",
      operationId: "deletePriceAssociation",
      inputSchema: priceAssociationIdInput,
      handler: async (input: unknown): Promise<string> => {
        const args = priceAssociationIdInput.parse(input);
        return client.deletePriceAssociation(args.priceAssociationId);
      },
    },
    {
      name: "get_price_association",
      description: "Retrieve the price association of a shopping scenario by its unique identifier.",
      method: "GET",
      path: "/_v/custom-prices/rules/{priceAssociationId}",
      operationId: "getPriceAssociation",
      inputSchema: priceAssociationIdInput,
      handler: async (input: unknown): Promise<PriceAssociation> => {
        const args = priceAssociationIdInput.parse(input);
        return client.getPriceAssociation(args.priceAssociationId);
      },
    },
    {
      name: "update_price_association",
      description: "Update the order type, delivery state and price table of an existing price association.",
      method: "PUT",
      path: "/_v/custom-prices/rules/{priceAssociationId}",
      operationId: "updatePriceAssociation",
      inputSchema: updatePriceAssociationInput,
      handler: async (input: unknown): Promise<PriceAssociation> => {
        const args = updatePriceAssociationInput.parse(input);
        return client.updatePriceAssociation(args.priceAssociationId, {
          orderType: args.orderType,
          pricetable: args.pricetable,
          state: args.state,
        });
      },
    },
    {
      name: "get_custom_prices_schema",
      description: "Retrieve the custom prices schema, meaning every criterion used by the shopping scenarios.",
      method: "GET",
      path: "/_v/custom-prices/session/schema",
      operationId: "getCustomPricesSchema",
      inputSchema: emptyInput,
      handler: async (input: unknown): Promise<CustomPricesSchema> => {
        emptyInput.parse(input);
        return client.getCustomPricesSchema();
      },
    },
    {
      name: "upsert_custom_prices_schema",
      description:
        "Create or update the custom prices schema: the criterion fields and whether the user's e-mail is used.",
      method: "POST",
      path: "/_v/custom-prices/session/schema",
      operationId: "upsertCustomPricesSchema",
      inputSchema: customPricesSchemaInput,
      handler: async (input: unknown): Promise<CustomPricesSchema> =>
        client.upsertCustomPricesSchema(customPricesSchemaInput.parse(input)),
    },
    {
      name: "update_order_configuration",
      description:
        "Update the Order Configuration with the serialized custom session keys; call it every time a configuration value changes.",
      method: "POST",
      path: "/sessions/",
      operationId: "updateOrderConfiguration",
      inputSchema: updateOrderConfigurationInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.updateOrderConfiguration(updateOrderConfigurationInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new PriceSimulationsClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new PriceSimulationsClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
