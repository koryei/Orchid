import { z } from "zod";
import {
  ApiError,
  NetLicensingClient,
  type ClientOptions,
  type NetLicensingEnvelope,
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

/** Semantic MCP server exposing every operation of the NetLicensing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-netlicensing.io-2.x-openapi";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const licenseNumberSchema = z.object({ licenseNumber: z.string().min(1) }).strict();
const licenseeNumberSchema = z.object({ licenseeNumber: z.string().min(1) }).strict();
const licenseTemplateNumberSchema = z.object({ licenseTemplateNumber: z.string().min(1) }).strict();
const paymentMethodNumberSchema = z.object({ paymentMethodNumber: z.string().min(1) }).strict();
const productNumberSchema = z.object({ productNumber: z.string().min(1) }).strict();
const productModuleNumberSchema = z.object({ productModuleNumber: z.string().min(1) }).strict();
const tokenNumberSchema = z.object({ tokenNumber: z.string().min(1) }).strict();
const transactionNumberSchema = z.object({ transactionNumber: z.string().min(1) }).strict();

const forceCascadeSchema = z.boolean().optional();

const licenseeCascadeSchema = licenseeNumberSchema.extend({ forceCascade: forceCascadeSchema }).strict();
const licenseTemplateCascadeSchema = licenseTemplateNumberSchema
  .extend({ forceCascade: forceCascadeSchema })
  .strict();
const productCascadeSchema = productNumberSchema.extend({ forceCascade: forceCascadeSchema }).strict();
const productModuleCascadeSchema = productModuleNumberSchema.extend({ forceCascade: forceCascadeSchema }).strict();

const licenseCreateSchema = z
  .object({
    licenseeNumber: z.string().min(1),
    licenseTemplateNumber: z.string().min(1),
    active: z.boolean(),
    number: z.string().optional(),
    name: z.string().optional(),
    parentfeature: z.string().optional(),
    quantity: z.string().optional(),
    usedQuantity: z.string().optional(),
    startDate: z.string().optional(),
    timeVolume: z.string().optional(),
    timeVolumePeriod: z.string().optional(),
    price: z.number().optional(),
    currency: z.string().optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

const licenseUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    number: z.string().optional(),
    name: z.string().optional(),
    parentfeature: z.string().optional(),
    quantity: z.string().optional(),
    usedQuantity: z.string().optional(),
    startDate: z.string().optional(),
    timeVolume: z.string().optional(),
    timeVolumePeriod: z.string().optional(),
    price: z.number().optional(),
    currency: z.string().optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

const licenseeCreateSchema = z
  .object({
    productNumber: z.string().min(1),
    active: z.boolean(),
    number: z.string().optional(),
    name: z.string().optional(),
    markedForTransfer: z.boolean().optional(),
  })
  .strict();

const licenseeUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    number: z.string().optional(),
    name: z.string().optional(),
    markedForTransfer: z.boolean().optional(),
  })
  .strict();

const licenseeTransferSchema = z.object({ sourceLicenseeNumber: z.string().min(1) }).strict();

const licenseeValidateSchema = z
  .object({
    action: z.enum(["checkOut", "checkIn"]).optional(),
    licenseeName: z.string().optional(),
    nodeSecret: z.string().optional(),
    productModuleNumber: z.string().optional(),
    productNumber: z.string().optional(),
    sessionId: z.string().optional(),
  })
  .strict();

const licenseTemplateCreateSchema = z
  .object({
    productModuleNumber: z.string().min(1),
    name: z.string().min(1),
    active: z.boolean(),
    licenseType: z.string().min(1),
    automatic: z.boolean().optional(),
    currency: z.string().optional(),
    hidden: z.boolean().optional(),
    hideLicenses: z.boolean().optional(),
    maxSessions: z.string().optional(),
    number: z.string().optional(),
    price: z.number().optional(),
    quantity: z.string().optional(),
    quota: z.string().optional(),
    timeVolume: z.string().optional(),
    timeVolumePeriod: z.string().optional(),
  })
  .strict();

const licenseTemplateUpdateSchema = z
  .object({
    name: z.string().optional(),
    active: z.boolean().optional(),
    licenseType: z.string().optional(),
    automatic: z.boolean().optional(),
    currency: z.string().optional(),
    hidden: z.boolean().optional(),
    hideLicenses: z.boolean().optional(),
    maxSessions: z.string().optional(),
    number: z.string().optional(),
    price: z.number().optional(),
    quantity: z.string().optional(),
    quota: z.string().optional(),
    timeVolume: z.string().optional(),
    timeVolumePeriod: z.string().optional(),
  })
  .strict();

const paymentMethodUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    "paypal.subject": z.string().optional(),
  })
  .strict();

const productCreateSchema = z
  .object({
    active: z.boolean(),
    name: z.string().min(1),
    version: z.string().min(1),
    number: z.string().optional(),
    description: z.string().optional(),
    licenseeAutoCreate: z.boolean().optional(),
    licensingInfo: z.string().optional(),
    vatMode: z.enum(["GROSS", "NET"]).optional(),
  })
  .strict();

const productUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    name: z.string().optional(),
    version: z.string().optional(),
    number: z.string().optional(),
    description: z.string().optional(),
    licenseeAutoCreate: z.boolean().optional(),
    licensingInfo: z.string().optional(),
    vatMode: z.enum(["GROSS", "NET"]).optional(),
  })
  .strict();

const productModuleCreateSchema = z
  .object({
    productNumber: z.string().min(1),
    active: z.boolean(),
    name: z.string().min(1),
    licensingModel: z.string().min(1),
    number: z.string().optional(),
    licenseTemplate: z.array(z.string()).optional(),
    nodeSecretMode: z.array(z.string()).optional(),
    maxCheckoutValidity: z.number().int().optional(),
    redThreshold: z.number().int().optional(),
    yellowThreshold: z.number().int().optional(),
  })
  .strict();

const productModuleUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    name: z.string().optional(),
    licensingModel: z.string().optional(),
    number: z.string().optional(),
    licenseTemplate: z.array(z.string()).optional(),
    nodeSecretMode: z.array(z.string()).optional(),
    maxCheckoutValidity: z.number().int().optional(),
    redThreshold: z.number().int().optional(),
    yellowThreshold: z.number().int().optional(),
  })
  .strict();

const tokenCreateSchema = z
  .object({
    tokenType: z.enum(["DEFAULT", "SHOP", "APIKEY"]),
    action: z.enum(["licenseeLogin"]).optional(),
    apiKeyRole: z
      .enum([
        "ROLE_APIKEY_LICENSEE",
        "ROLE_APIKEY_ANALYTICS",
        "ROLE_APIKEY_OPERATION",
        "ROLE_APIKEY_MAINTENANCE",
        "ROLE_APIKEY_ADMIN",
      ])
      .optional(),
    cancelURL: z.string().optional(),
    cancelURLTitle: z.string().optional(),
    licenseTemplateNumber: z.string().optional(),
    licenseeNumber: z.string().optional(),
    predefinedShoppingItem: z.string().optional(),
    privateKey: z.string().optional(),
    productNumber: z.string().optional(),
    successURL: z.string().optional(),
    successURLTitle: z.string().optional(),
    type: z.enum(["ACTION"]).optional(),
  })
  .strict();

const transactionCreateSchema = z
  .object({
    active: z.boolean(),
    status: z.enum(["CANCELLED", "CLOSED", "PENDING"]),
    source: z.enum(["SHOP"]),
    dateClosed: z.string().optional(),
    dateCreated: z.string().optional(),
    licenseeNumber: z.string().optional(),
    number: z.string().optional(),
    paymentMethod: z.string().optional(),
  })
  .strict();

const transactionUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    status: z.enum(["CANCELLED", "CLOSED", "PENDING"]).optional(),
    source: z.enum(["SHOP"]).optional(),
    dateClosed: z.string().optional(),
    dateCreated: z.string().optional(),
    number: z.string().optional(),
    paymentMethod: z.string().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<NetLicensingEnvelope>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) => run(definition.inputSchema, input, definition.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetLicensingClient): readonly McpTool[] {
  return [
    defineTool({
      name: "list_licenses",
      description: "List all Licenses of the current Vendor (GET /license).",
      method: "GET",
      path: "/license",
      operationId: "listLicenses",
      inputSchema: emptySchema,
      execute: () => client.listLicenses(),
    }),
    defineTool({
      name: "create_license",
      description: "Create a new License for a Licensee and License Template (POST /license).",
      method: "POST",
      path: "/license",
      operationId: "createLicense",
      inputSchema: licenseCreateSchema,
      execute: (parsed) => client.createLicense(parsed),
    }),
    defineTool({
      name: "get_license",
      description: "Get a License by its unique licenseNumber (GET /license/{licenseNumber}).",
      method: "GET",
      path: "/license/{licenseNumber}",
      operationId: "getLicense",
      inputSchema: licenseNumberSchema,
      execute: (parsed) => client.getLicense(parsed.licenseNumber),
    }),
    defineTool({
      name: "update_license",
      description: "Update a License by its licenseNumber (POST /license/{licenseNumber}).",
      method: "POST",
      path: "/license/{licenseNumber}",
      operationId: "updateLicense",
      inputSchema: licenseNumberSchema.extend(licenseUpdateSchema.shape).strict(),
      execute: ({ licenseNumber, ...body }) => client.updateLicense(licenseNumber, body),
    }),
    defineTool({
      name: "delete_license",
      description: "Delete a License by its licenseNumber (DELETE /license/{licenseNumber}).",
      method: "DELETE",
      path: "/license/{licenseNumber}",
      operationId: "deleteLicense",
      inputSchema: licenseNumberSchema,
      execute: (parsed) => client.deleteLicense(parsed.licenseNumber),
    }),
    defineTool({
      name: "list_licensees",
      description: "List all Licensees of the current Vendor (GET /licensee).",
      method: "GET",
      path: "/licensee",
      operationId: "listLicensees",
      inputSchema: emptySchema,
      execute: () => client.listLicensees(),
    }),
    defineTool({
      name: "create_licensee",
      description: "Create a new Licensee inside a Product (POST /licensee).",
      method: "POST",
      path: "/licensee",
      operationId: "createLicensee",
      inputSchema: licenseeCreateSchema,
      execute: (parsed) => client.createLicensee(parsed),
    }),
    defineTool({
      name: "get_licensee",
      description: "Get a Licensee by its licenseeNumber (GET /licensee/{licenseeNumber}).",
      method: "GET",
      path: "/licensee/{licenseeNumber}",
      operationId: "getLicensee",
      inputSchema: licenseeNumberSchema,
      execute: (parsed) => client.getLicensee(parsed.licenseeNumber),
    }),
    defineTool({
      name: "update_licensee",
      description: "Update a Licensee by its licenseeNumber (POST /licensee/{licenseeNumber}).",
      method: "POST",
      path: "/licensee/{licenseeNumber}",
      operationId: "updateLicensee",
      inputSchema: licenseeNumberSchema.extend(licenseeUpdateSchema.shape).strict(),
      execute: ({ licenseeNumber, ...body }) => client.updateLicensee(licenseeNumber, body),
    }),
    defineTool({
      name: "delete_licensee",
      description: "Delete a Licensee, optionally cascading to descendants (DELETE /licensee/{licenseeNumber}).",
      method: "DELETE",
      path: "/licensee/{licenseeNumber}",
      operationId: "deleteLicensee",
      inputSchema: licenseeCascadeSchema,
      execute: (parsed) => client.deleteLicensee(parsed.licenseeNumber, parsed.forceCascade),
    }),
    defineTool({
      name: "transfer_licenses",
      description: "Transfer Licenses from a source Licensee to this Licensee (POST /licensee/{licenseeNumber}/transfer).",
      method: "POST",
      path: "/licensee/{licenseeNumber}/transfer",
      operationId: "transferLicenses",
      inputSchema: licenseeNumberSchema.extend(licenseeTransferSchema.shape).strict(),
      execute: ({ licenseeNumber, ...body }) => client.transferLicenses(licenseeNumber, body),
    }),
    defineTool({
      name: "validate_licensee",
      description: "Validate the active Licenses of a Licensee (POST /licensee/{licenseeNumber}/validate).",
      method: "POST",
      path: "/licensee/{licenseeNumber}/validate",
      operationId: "validateLicensee",
      inputSchema: licenseeNumberSchema.extend(licenseeValidateSchema.shape).strict(),
      execute: ({ licenseeNumber, ...body }) => client.validateLicensee(licenseeNumber, body),
    }),
    defineTool({
      name: "list_license_templates",
      description: "List all License Templates of the current Vendor (GET /licensetemplate).",
      method: "GET",
      path: "/licensetemplate",
      operationId: "listLicenseTemplates",
      inputSchema: emptySchema,
      execute: () => client.listLicenseTemplates(),
    }),
    defineTool({
      name: "create_license_template",
      description: "Create a new License Template for a Product Module (POST /licensetemplate).",
      method: "POST",
      path: "/licensetemplate",
      operationId: "createLicenseTemplate",
      inputSchema: licenseTemplateCreateSchema,
      execute: (parsed) => client.createLicenseTemplate(parsed),
    }),
    defineTool({
      name: "get_license_template",
      description: "Get a License Template by its number (GET /licensetemplate/{licenseTemplateNumber}).",
      method: "GET",
      path: "/licensetemplate/{licenseTemplateNumber}",
      operationId: "getLicenseTemplate",
      inputSchema: licenseTemplateNumberSchema,
      execute: (parsed) => client.getLicenseTemplate(parsed.licenseTemplateNumber),
    }),
    defineTool({
      name: "update_license_template",
      description: "Update a License Template by its number (POST /licensetemplate/{licenseTemplateNumber}).",
      method: "POST",
      path: "/licensetemplate/{licenseTemplateNumber}",
      operationId: "updateLicenseTemplate",
      inputSchema: licenseTemplateNumberSchema.extend(licenseTemplateUpdateSchema.shape).strict(),
      execute: ({ licenseTemplateNumber, ...body }) => client.updateLicenseTemplate(licenseTemplateNumber, body),
    }),
    defineTool({
      name: "delete_license_template",
      description:
        "Delete a License Template, optionally cascading to descendants (DELETE /licensetemplate/{licenseTemplateNumber}).",
      method: "DELETE",
      path: "/licensetemplate/{licenseTemplateNumber}",
      operationId: "deleteLicenseTemplate",
      inputSchema: licenseTemplateCascadeSchema,
      execute: (parsed) => client.deleteLicenseTemplate(parsed.licenseTemplateNumber, parsed.forceCascade),
    }),
    defineTool({
      name: "list_payment_methods",
      description: "List all Payment Methods of the current Vendor (GET /paymentmethod).",
      method: "GET",
      path: "/paymentmethod",
      operationId: "listPaymentMethods",
      inputSchema: emptySchema,
      execute: () => client.listPaymentMethods(),
    }),
    defineTool({
      name: "get_payment_method",
      description: "Get a Payment Method by its number (GET /paymentmethod/{paymentMethodNumber}).",
      method: "GET",
      path: "/paymentmethod/{paymentMethodNumber}",
      operationId: "getPaymentMethod",
      inputSchema: paymentMethodNumberSchema,
      execute: (parsed) => client.getPaymentMethod(parsed.paymentMethodNumber),
    }),
    defineTool({
      name: "update_payment_method",
      description: "Update a Payment Method by its number (POST /paymentmethod/{paymentMethodNumber}).",
      method: "POST",
      path: "/paymentmethod/{paymentMethodNumber}",
      operationId: "updatePaymentMethod",
      inputSchema: paymentMethodNumberSchema.extend(paymentMethodUpdateSchema.shape).strict(),
      execute: ({ paymentMethodNumber, ...body }) => client.updatePaymentMethod(paymentMethodNumber, body),
    }),
    defineTool({
      name: "list_products",
      description: "List all configured Products of the current Vendor (GET /product).",
      method: "GET",
      path: "/product",
      operationId: "listProducts",
      inputSchema: emptySchema,
      execute: () => client.listProducts(),
    }),
    defineTool({
      name: "create_product",
      description: "Create a new Product (POST /product).",
      method: "POST",
      path: "/product",
      operationId: "createProduct",
      inputSchema: productCreateSchema,
      execute: (parsed) => client.createProduct(parsed),
    }),
    defineTool({
      name: "get_product",
      description: "Get a Product by its productNumber (GET /product/{productNumber}).",
      method: "GET",
      path: "/product/{productNumber}",
      operationId: "productNumber",
      inputSchema: productNumberSchema,
      execute: (parsed) => client.getProduct(parsed.productNumber),
    }),
    defineTool({
      name: "update_product",
      description: "Update a Product by its productNumber (POST /product/{productNumber}).",
      method: "POST",
      path: "/product/{productNumber}",
      operationId: "updateProduct",
      inputSchema: productNumberSchema.extend(productUpdateSchema.shape).strict(),
      execute: ({ productNumber, ...body }) => client.updateProduct(productNumber, body),
    }),
    defineTool({
      name: "delete_product",
      description: "Delete a Product, optionally cascading to descendants (DELETE /product/{productNumber}).",
      method: "DELETE",
      path: "/product/{productNumber}",
      operationId: "deleteProduct",
      inputSchema: productCascadeSchema,
      execute: (parsed) => client.deleteProduct(parsed.productNumber, parsed.forceCascade),
    }),
    defineTool({
      name: "list_product_modules",
      description: "List all Product Modules of the current Vendor (GET /productmodule).",
      method: "GET",
      path: "/productmodule",
      operationId: "listProductModules",
      inputSchema: emptySchema,
      execute: () => client.listProductModules(),
    }),
    defineTool({
      name: "create_product_module",
      description: "Create a new Product Module inside a Product (POST /productmodule).",
      method: "POST",
      path: "/productmodule",
      operationId: "createProductModule",
      inputSchema: productModuleCreateSchema,
      execute: (parsed) => client.createProductModule(parsed),
    }),
    defineTool({
      name: "get_product_module",
      description: "Get a Product Module by its number (GET /productmodule/{productModuleNumber}).",
      method: "GET",
      path: "/productmodule/{productModuleNumber}",
      operationId: "getProductModule",
      inputSchema: productModuleNumberSchema,
      execute: (parsed) => client.getProductModule(parsed.productModuleNumber),
    }),
    defineTool({
      name: "update_product_module",
      description: "Update a Product Module by its number (POST /productmodule/{productModuleNumber}).",
      method: "POST",
      path: "/productmodule/{productModuleNumber}",
      operationId: "updateProductModule",
      inputSchema: productModuleNumberSchema.extend(productModuleUpdateSchema.shape).strict(),
      execute: ({ productModuleNumber, ...body }) => client.updateProductModule(productModuleNumber, body),
    }),
    defineTool({
      name: "delete_product_module",
      description:
        "Delete a Product Module, optionally cascading to descendants (DELETE /productmodule/{productModuleNumber}).",
      method: "DELETE",
      path: "/productmodule/{productModuleNumber}",
      operationId: "deleteProductModule",
      inputSchema: productModuleCascadeSchema,
      execute: (parsed) => client.deleteProductModule(parsed.productModuleNumber, parsed.forceCascade),
    }),
    defineTool({
      name: "list_tokens",
      description: "List all tokens of the current Vendor (GET /token).",
      method: "GET",
      path: "/token",
      operationId: "listTokens",
      inputSchema: emptySchema,
      execute: () => client.listTokens(),
    }),
    defineTool({
      name: "create_token",
      description: "Create a token by tokenType and additional token parameters (POST /token).",
      method: "POST",
      path: "/token",
      operationId: "createToken",
      inputSchema: tokenCreateSchema,
      execute: (parsed) => client.createToken(parsed),
    }),
    defineTool({
      name: "get_token",
      description: "Get a token by its number (GET /token/{tokenNumber}).",
      method: "GET",
      path: "/token/{tokenNumber}",
      operationId: "getToken",
      inputSchema: tokenNumberSchema,
      execute: (parsed) => client.getToken(parsed.tokenNumber),
    }),
    defineTool({
      name: "delete_token",
      description: "Delete a token by its number (DELETE /token/{tokenNumber}).",
      method: "DELETE",
      path: "/token/{tokenNumber}",
      operationId: "deleteToken",
      inputSchema: tokenNumberSchema,
      execute: (parsed) => client.deleteToken(parsed.tokenNumber),
    }),
    defineTool({
      name: "list_transactions",
      description: "List all Transactions of the current Vendor (GET /transaction).",
      method: "GET",
      path: "/transaction",
      operationId: "listTransactions",
      inputSchema: emptySchema,
      execute: () => client.listTransactions(),
    }),
    defineTool({
      name: "create_transaction",
      description: "Create a new Transaction (POST /transaction).",
      method: "POST",
      path: "/transaction",
      operationId: "createTransaction",
      inputSchema: transactionCreateSchema,
      execute: (parsed) => client.createTransaction(parsed),
    }),
    defineTool({
      name: "get_transaction",
      description: "Get a Transaction by its number (GET /transaction/{transactionNumber}).",
      method: "GET",
      path: "/transaction/{transactionNumber}",
      operationId: "getTransaction",
      inputSchema: transactionNumberSchema,
      execute: (parsed) => client.getTransaction(parsed.transactionNumber),
    }),
    defineTool({
      name: "update_transaction",
      description: "Update a Transaction by its number (POST /transaction/{transactionNumber}).",
      method: "POST",
      path: "/transaction/{transactionNumber}",
      operationId: "updateTransaction",
      inputSchema: transactionNumberSchema.extend(transactionUpdateSchema.shape).strict(),
      execute: ({ transactionNumber, ...body }) => client.updateTransaction(transactionNumber, body),
    }),
    defineTool({
      name: "list_license_types",
      description: "List all License Types supported by the service (GET /utility/licenseTypes).",
      method: "GET",
      path: "/utility/licenseTypes",
      operationId: "licenseTypes",
      inputSchema: emptySchema,
      execute: () => client.licenseTypes(),
    }),
    defineTool({
      name: "list_licensing_models",
      description: "List all licensing models supported by the service (GET /utility/licensingModels).",
      method: "GET",
      path: "/utility/licensingModels",
      operationId: "licensingModels",
      inputSchema: emptySchema,
      execute: () => client.licensingModels(),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetLicensingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetLicensingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetLicensingClient());

export type { ClientOptions };
