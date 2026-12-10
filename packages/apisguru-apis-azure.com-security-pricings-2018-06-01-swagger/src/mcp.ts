import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  PRICING_PATH_TEMPLATE,
  PRICINGS_PATH_TEMPLATE,
  type ClientOptions,
  type Pricing,
  type PricingList,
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

/** Semantic MCP server exposing every operation of the pricing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-pricings-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version for the operation query parameter, e.g. 2018-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription ID (GUID) that owns the pricing configuration");

const pricingNameSchema = z
  .string()
  .min(1)
  .describe('Name of the pricing configuration, e.g. "VirtualMachines"');

const pricingTierSchema = z
  .enum(["Free", "Standard"])
  .describe("The pricing tier value: Free or Standard");

const pricingPropertiesSchema = z
  .object({
    freeTrialRemainingTime: z
      .string()
      .optional()
      .describe("Duration left for the subscription free trial period in ISO 8601 form"),
    pricingTier: pricingTierSchema,
  })
  .strict();

const pricingBodySchema = z
  .object({
    id: z.string().optional().describe("Resource id"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: pricingPropertiesSchema.optional().describe("Pricing properties for the scope"),
  })
  .strict()
  .describe("Pricing object to create or update");

const pricingsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const pricingsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    pricingName: pricingNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const pricingsUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    pricingName: pricingNameSchema,
    apiVersion: apiVersionSchema,
    pricing: pricingBodySchema,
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
      name: "pricings_list",
      description:
        "Lists Security Center pricing configurations in the subscription from GET " +
        `${PRICINGS_PATH_TEMPLATE}.`,
      method: "GET",
      path: PRICINGS_PATH_TEMPLATE,
      operationId: "Pricings_List",
      inputSchema: pricingsListSchema,
      handler: (input) =>
        run(pricingsListSchema, input, async (parsed): Promise<PricingList> =>
          client.pricingsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pricings_get",
      description:
        "Gets a provided Security Center pricing configuration in the subscription from GET " +
        `${PRICING_PATH_TEMPLATE}.`,
      method: "GET",
      path: PRICING_PATH_TEMPLATE,
      operationId: "Pricings_Get",
      inputSchema: pricingsGetSchema,
      handler: (input) =>
        run(pricingsGetSchema, input, async (parsed): Promise<Pricing> =>
          client.pricingsGet({
            subscriptionId: parsed.subscriptionId,
            pricingName: parsed.pricingName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pricings_update",
      description:
        "Updates a provided Security Center pricing configuration in the subscription from PUT " +
        `${PRICING_PATH_TEMPLATE}.`,
      method: "PUT",
      path: PRICING_PATH_TEMPLATE,
      operationId: "Pricings_Update",
      inputSchema: pricingsUpdateSchema,
      handler: (input) =>
        run(pricingsUpdateSchema, input, async (parsed): Promise<Pricing> =>
          client.pricingsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              pricingName: parsed.pricingName,
              apiVersion: parsed.apiVersion,
            },
            parsed.pricing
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
