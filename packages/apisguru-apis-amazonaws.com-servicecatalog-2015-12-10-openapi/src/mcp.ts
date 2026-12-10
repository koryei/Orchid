/**
 * Semantic MCP server for AWS Service Catalog (2015-12-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  ServiceCatalogClient,
  operationPath,
  type JsonObject,
  type OperationId,
  type OperationOutput,
  type OperationRequest,
} from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("Service Catalog resource identifier, e.g. port-2qwzkwxt3y5fk or prod-abcdzk7xy33qa.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().min(1).max(256).describe("Tag value."),
  })
  .describe("A key-value tag.");

const associationSchema = z
  .object({
    ServiceActionId: idSchema.describe("Self-service action identifier, e.g. act-fs7abcd89wxyz."),
    ProductId: idSchema.describe("Product identifier."),
    ProvisioningArtifactId: idSchema.describe("Provisioning artifact identifier."),
  })
  .describe("Self-service action association: action, product and artifact identifiers.");

const organizationNodeSchema = z
  .object({
    Type: z
      .enum(["ORGANIZATION", "ORGANIZATIONAL_UNIT", "ACCOUNT"])
      .optional()
      .describe("Type of the organization node."),
    Value: z.string().max(100).optional().describe("Identifier of the organization node."),
  })
  .describe("Organization node a portfolio is shared with.");

const tokenSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\w+$/)
  .describe("Customer-chosen token that makes repeated requests idempotent.");

/**
 * Every request field understood by the Service Catalog API, with its strict
 * Zod type. Operation schemas pick from this table.
 */
const FIELDS = {
  AcceptLanguage: z.string().max(100).describe("Language code: jp or zh."),
  Id: idSchema,
  PortfolioId: idSchema.describe("Portfolio identifier."),
  ProductId: idSchema.describe("Product identifier."),
  ProvisioningArtifactId: idSchema.describe("Provisioning artifact identifier."),
  ServiceActionId: idSchema.describe("Self-service action identifier."),
  TagOptionId: idSchema.describe("TagOption identifier."),
  ResourceId: idSchema.describe("Resource identifier: a portfolio id or a product id."),
  BudgetName: z.string().min(1).max(100).describe("Name of the budget."),
  PlanId: idSchema.describe("Plan identifier."),
  CopyProductToken: idSchema.describe("Token returned by CopyProduct."),
  PortfolioShareToken: idSchema.describe("Token for a portfolio share operation."),
  ProvisionedProductId: idSchema.describe("Provisioned product identifier."),
  RecordId: idSchema.describe("Record identifier."),
  WorkflowToken: z
    .string()
    .min(1)
    .max(20000)
    .describe("Encrypted engine workflow execution payload."),
  IdempotencyToken: tokenSchema,
  ExecuteToken: tokenSchema.describe("Idempotency token for the execute request."),
  ProvisionToken: tokenSchema.describe("Idempotency token for the provision request."),
  TerminateToken: tokenSchema.describe("Idempotency token for the terminate request."),
  UpdateToken: tokenSchema.describe("Idempotency token for the update request."),
  PrincipalARN: z
    .string()
    .min(20)
    .max(2000)
    .describe("ARN of the principal (user, role or group); IAM_PATTERN ARNs omit the account id."),
  PrincipalType: z
    .enum(["IAM", "IAM_PATTERN"])
    .describe("IAM for fully defined ARNs, IAM_PATTERN for wildcard ARNs without an account id."),
  Tags: z.array(tagSchema).max(50).describe("One or more tags."),
  TagKeys: z.array(z.string().min(1).max(128)).max(50).describe("Tag keys to remove."),
  PageSize: z.number().int().min(0).max(100).describe("Maximum number of items per page."),
  PageToken: z.string().max(10000).describe("Pagination token from a previous call."),
  Type: z.string().min(1).max(100).describe("Discriminator of the request, such as a share type."),
  Status: z.enum(["SUCCEEDED", "FAILED"]).describe("Outcome of the engine workflow execution."),
  Name: z.string().min(1).max(100).describe("Display name of the resource."),
  DisplayName: z.string().min(1).max(100).describe("Name shown to end users."),
  Description: z.string().max(2000).describe("Human readable description."),
  ProviderName: z.string().min(1).max(100).describe("Portfolio provider."),
  Owner: z.string().max(100).describe("Product owner."),
  Key: z.string().min(1).max(128).describe("TagOption key."),
  Value: z.string().min(1).max(256).describe("TagOption value."),
  PhysicalId: z.string().min(1).max(200).describe("Physical id of the resource, such as a stack ARN."),
  ProvisionedProductName: z
    .string()
    .min(1)
    .max(128)
    .describe("User-friendly provisioned product name, unique per account."),
  SourceProductArn: z.string().min(20).max(2000).describe("ARN of the source product."),
  PlanName: z.string().min(1).max(100).describe("Plan name."),
  PlanType: z.enum(["CLOUDFORMATION"]).describe("Plan type."),
  ProductType: z.string().min(1).max(100).describe("Product type."),
  DefinitionType: z.enum(["SSM_AUTOMATION"]).describe("Service action definition type."),
  Definition: z
    .record(z.string())
    .describe("Service action definition, e.g. Name, Version, AssumeRole and Parameters."),
  Parameters: z
    .union([z.string(), z.record(z.unknown())])
    .describe("Constraint parameters as a JSON string, or provisioning artifact parameters."),
  ServiceActionAssociations: z
    .array(associationSchema)
    .min(1)
    .max(50)
    .describe("One or more action, product and artifact associations."),
  ProvisionedProductProperties: z
    .record(z.string())
    .describe("Map of OWNER or LAUNCH_ROLE properties to their values."),
  OrganizationNodeType: z
    .enum(["ORGANIZATION", "ORGANIZATIONAL_UNIT", "ACCOUNT"])
    .describe("Type of organization node to list."),
  OrganizationNode: organizationNodeSchema,
  PortfolioShareType: z
    .enum(["IMPORTED", "AWS_SERVICECATALOG", "AWS_ORGANIZATIONS"])
    .describe("Type of shared portfolio."),
  AccountId: z.string().regex(/^\d{12}$/).describe("Twelve digit AWS account id."),
  NotificationArns: z
    .array(z.string().min(1).max(1224))
    .max(5)
    .describe("SNS topic ARNs that receive stack events."),
  PathId: idSchema.describe("Launch path identifier."),
  ProvisioningParameters: z
    .array(z.object({ Key: z.string(), Value: z.string().optional() }))
    .describe("Parameters used to provision the product."),
} satisfies Record<string, z.ZodTypeAny>;

/** Every field name understood by the request schemas. */
type FieldName = keyof typeof FIELDS;

const FIELD_ENTRIES = Object.entries(FIELDS) as Array<[FieldName, z.ZodTypeAny]>;

/** Metadata for one MCP tool generated from the OpenAPI operation. */
interface OperationMeta {
  readonly description: string;
  readonly required: readonly FieldName[];
}

function buildInputSchema(required: readonly FieldName[]): z.ZodTypeAny {
  const requiredSet = new Set<string>(required);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [key, schema] of FIELD_ENTRIES) {
    shape[key] = requiredSet.has(key) ? schema : schema.optional();
  }
  return z.object(shape).passthrough();
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ServiceCatalogClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ServiceCatalogClient;
}

let sharedClient: ServiceCatalogClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ServiceCatalogClient {
  if (sharedClient === null) {
    sharedClient = new ServiceCatalogClient();
  }
  return sharedClient;
}

/** Per-operation description and required request fields, from the OpenAPI document. */
const OPERATION_META: Record<OperationId, OperationMeta> = {
  AcceptPortfolioShare: {
    description: "Accepts an offer to share the specified portfolio.",
    required: ["PortfolioId"],
  },
  AssociateBudgetWithResource: {
    description: "Associates the specified budget with the specified resource.",
    required: ["BudgetName", "ResourceId"],
  },
  AssociatePrincipalWithPortfolio: {
    description: "Associates the specified principal ARN with the specified portfolio.",
    required: ["PortfolioId", "PrincipalARN", "PrincipalType"],
  },
  AssociateProductWithPortfolio: {
    description: "Associates the specified product with the specified portfolio.",
    required: ["ProductId", "PortfolioId"],
  },
  AssociateServiceActionWithProvisioningArtifact: {
    description: "Associates a self-service action with a provisioning artifact.",
    required: ["ProductId", "ProvisioningArtifactId", "ServiceActionId"],
  },
  AssociateTagOptionWithResource: {
    description: "Associates the specified TagOption with a portfolio or product.",
    required: ["ResourceId", "TagOptionId"],
  },
  BatchAssociateServiceActionWithProvisioningArtifact: {
    description: "Associates multiple self-service actions with provisioning artifacts.",
    required: ["ServiceActionAssociations"],
  },
  BatchDisassociateServiceActionFromProvisioningArtifact: {
    description: "Disassociates a batch of self-service actions from a provisioning artifact.",
    required: ["ServiceActionAssociations"],
  },
  CopyProduct: {
    description: "Copies the specified source product to a target or brand-new product.",
    required: ["SourceProductArn", "IdempotencyToken"],
  },
  CreateConstraint: {
    description: "Creates a constraint on a product within a portfolio.",
    required: ["PortfolioId", "ProductId", "Parameters", "Type", "IdempotencyToken"],
  },
  CreatePortfolio: {
    description: "Creates a portfolio.",
    required: ["DisplayName", "ProviderName", "IdempotencyToken"],
  },
  CreatePortfolioShare: {
    description: "Shares the specified portfolio with an account or organization node.",
    required: ["PortfolioId"],
  },
  CreateProduct: {
    description: "Creates a product.",
    required: ["Name", "Owner", "ProductType", "IdempotencyToken"],
  },
  CreateProvisionedProductPlan: {
    description: "Creates a plan for provisioning or updating a product.",
    required: [
      "PlanName",
      "PlanType",
      "ProductId",
      "ProvisionedProductName",
      "ProvisioningArtifactId",
      "IdempotencyToken",
    ],
  },
  CreateProvisioningArtifact: {
    description: "Creates a provisioning artifact (product version) for a product.",
    required: ["ProductId", "Parameters", "IdempotencyToken"],
  },
  CreateServiceAction: {
    description: "Creates a self-service action.",
    required: ["Name", "DefinitionType", "Definition", "IdempotencyToken"],
  },
  CreateTagOption: {
    description: "Creates a TagOption.",
    required: ["Key", "Value"],
  },
  DeleteConstraint: {
    description: "Deletes the specified constraint.",
    required: ["Id"],
  },
  DeletePortfolio: {
    description: "Deletes the specified portfolio.",
    required: ["Id"],
  },
  DeletePortfolioShare: {
    description: "Stops sharing the portfolio with an account or organization node.",
    required: ["PortfolioId"],
  },
  DeleteProduct: {
    description: "Deletes the specified product.",
    required: ["Id"],
  },
  DeleteProvisionedProductPlan: {
    description: "Deletes the specified plan.",
    required: ["PlanId"],
  },
  DeleteProvisioningArtifact: {
    description: "Deletes a provisioning artifact for the specified product.",
    required: ["ProductId", "ProvisioningArtifactId"],
  },
  DeleteServiceAction: {
    description: "Deletes a self-service action.",
    required: ["Id"],
  },
  DeleteTagOption: {
    description: "Deletes the specified TagOption.",
    required: ["Id"],
  },
  DescribeConstraint: {
    description: "Gets information about the specified constraint.",
    required: ["Id"],
  },
  DescribeCopyProductStatus: {
    description: "Gets the status of the specified copy product operation.",
    required: ["CopyProductToken"],
  },
  DescribePortfolio: {
    description: "Gets information about the specified portfolio.",
    required: ["Id"],
  },
  DescribePortfolioShareStatus: {
    description: "Gets the status of the specified portfolio share operation.",
    required: ["PortfolioShareToken"],
  },
  DescribePortfolioShares: {
    description: "Returns a summary of each portfolio share created for a portfolio.",
    required: ["PortfolioId", "Type"],
  },
  DescribeProduct: {
    description: "Gets information about the specified product.",
    required: [],
  },
  DescribeProductAsAdmin: {
    description: "Gets information about the specified product with administrator access.",
    required: [],
  },
  DescribeProductView: {
    description: "Gets information about the specified product view.",
    required: ["Id"],
  },
  DescribeProvisionedProduct: {
    description: "Gets information about the specified provisioned product.",
    required: [],
  },
  DescribeProvisionedProductPlan: {
    description: "Gets information about the resource changes of the specified plan.",
    required: ["PlanId"],
  },
  DescribeProvisioningArtifact: {
    description: "Gets information about a provisioning artifact of a product.",
    required: [],
  },
  DescribeProvisioningParameters: {
    description: "Gets the configuration required to provision a product.",
    required: [],
  },
  DescribeRecord: {
    description: "Gets information about the specified request operation.",
    required: ["Id"],
  },
  DescribeServiceAction: {
    description: "Describes a self-service action.",
    required: ["Id"],
  },
  DescribeServiceActionExecutionParameters: {
    description: "Finds the default parameters of a self-service action on a provisioned product.",
    required: ["ProvisionedProductId", "ServiceActionId"],
  },
  DescribeTagOption: {
    description: "Gets information about the specified TagOption.",
    required: ["Id"],
  },
  DisableAWSOrganizationsAccess: {
    description: "Disables portfolio sharing through the Organizations service.",
    required: [],
  },
  DisassociateBudgetFromResource: {
    description: "Disassociates the specified budget from the specified resource.",
    required: ["BudgetName", "ResourceId"],
  },
  DisassociatePrincipalFromPortfolio: {
    description: "Disassociates a previously associated principal ARN from a portfolio.",
    required: ["PortfolioId", "PrincipalARN"],
  },
  DisassociateProductFromPortfolio: {
    description: "Disassociates the specified product from the specified portfolio.",
    required: ["ProductId", "PortfolioId"],
  },
  DisassociateServiceActionFromProvisioningArtifact: {
    description: "Disassociates a self-service action from a provisioning artifact.",
    required: ["ProductId", "ProvisioningArtifactId", "ServiceActionId"],
  },
  DisassociateTagOptionFromResource: {
    description: "Disassociates the specified TagOption from the specified resource.",
    required: ["ResourceId", "TagOptionId"],
  },
  EnableAWSOrganizationsAccess: {
    description: "Enables portfolio sharing through the Organizations service.",
    required: [],
  },
  ExecuteProvisionedProductPlan: {
    description: "Provisions or modifies a product based on a plan's resource changes.",
    required: ["PlanId", "IdempotencyToken"],
  },
  ExecuteProvisionedProductServiceAction: {
    description: "Executes a self-service action against a provisioned product.",
    required: ["ProvisionedProductId", "ServiceActionId", "ExecuteToken"],
  },
  GetAWSOrganizationsAccessStatus: {
    description: "Gets the access status of the Organizations portfolio share feature.",
    required: [],
  },
  GetProvisionedProductOutputs: {
    description: "Returns the output key/value pairs of a provisioned product.",
    required: [],
  },
  ImportAsProvisionedProduct: {
    description: "Imports a resource as a provisioned product.",
    required: [
      "ProductId",
      "ProvisioningArtifactId",
      "ProvisionedProductName",
      "PhysicalId",
      "IdempotencyToken",
    ],
  },
  ListAcceptedPortfolioShares: {
    description: "Lists imported portfolios that were accepted by this account.",
    required: [],
  },
  ListBudgetsForResource: {
    description: "Lists all budgets associated with the specified resource.",
    required: ["ResourceId"],
  },
  ListConstraintsForPortfolio: {
    description: "Lists the constraints for the specified portfolio and product.",
    required: ["PortfolioId"],
  },
  ListLaunchPaths: {
    description: "Lists the paths to the specified product.",
    required: ["ProductId"],
  },
  ListOrganizationPortfolioAccess: {
    description: "Lists the organization nodes that have access to the specified portfolio.",
    required: ["PortfolioId", "OrganizationNodeType"],
  },
  ListPortfolioAccess: {
    description: "Lists the account IDs that have access to the specified portfolio.",
    required: ["PortfolioId"],
  },
  ListPortfolios: {
    description: "Lists all portfolios in the catalog.",
    required: [],
  },
  ListPortfoliosForProduct: {
    description: "Lists all portfolios the specified product is associated with.",
    required: ["ProductId"],
  },
  ListPrincipalsForPortfolio: {
    description: "Lists all principals associated with the specified portfolio.",
    required: ["PortfolioId"],
  },
  ListProvisionedProductPlans: {
    description: "Lists the plans for a provisioned product or all plans the user can see.",
    required: [],
  },
  ListProvisioningArtifacts: {
    description: "Lists all provisioning artifacts for the specified product.",
    required: ["ProductId"],
  },
  ListProvisioningArtifactsForServiceAction: {
    description: "Lists all provisioning artifacts for the specified self-service action.",
    required: ["ServiceActionId"],
  },
  ListRecordHistory: {
    description: "Lists the specified requests or all performed requests.",
    required: [],
  },
  ListResourcesForTagOption: {
    description: "Lists the resources associated with the specified TagOption.",
    required: ["TagOptionId"],
  },
  ListServiceActions: {
    description: "Lists all self-service actions.",
    required: [],
  },
  ListServiceActionsForProvisioningArtifact: {
    description: "Lists self-service actions associated with a product and artifact.",
    required: ["ProductId", "ProvisioningArtifactId"],
  },
  ListStackInstancesForProvisionedProduct: {
    description: "Lists stack instances of a CFN_STACKSET provisioned product.",
    required: ["ProvisionedProductId"],
  },
  ListTagOptions: {
    description: "Lists the specified TagOptions or all TagOptions.",
    required: [],
  },
  NotifyProvisionProductEngineWorkflowResult: {
    description: "Notifies the result of a provisioning engine execution.",
    required: ["WorkflowToken", "RecordId", "Status", "IdempotencyToken"],
  },
  NotifyTerminateProvisionedProductEngineWorkflowResult: {
    description: "Notifies the result of a terminate engine execution.",
    required: ["WorkflowToken", "RecordId", "Status", "IdempotencyToken"],
  },
  NotifyUpdateProvisionedProductEngineWorkflowResult: {
    description: "Notifies the result of an update engine execution.",
    required: ["WorkflowToken", "RecordId", "Status", "IdempotencyToken"],
  },
  ProvisionProduct: {
    description: "Provisions the specified product.",
    required: ["ProvisionedProductName", "ProvisionToken"],
  },
  RejectPortfolioShare: {
    description: "Rejects an offer to share the specified portfolio.",
    required: ["PortfolioId"],
  },
  ScanProvisionedProducts: {
    description: "Lists the provisioned products that are available (not terminated).",
    required: [],
  },
  SearchProducts: {
    description: "Gets information about the products the caller has access to.",
    required: [],
  },
  SearchProductsAsAdmin: {
    description: "Gets information about products for a portfolio or all products.",
    required: [],
  },
  SearchProvisionedProducts: {
    description: "Gets information about provisioned products matching given criteria.",
    required: [],
  },
  TerminateProvisionedProduct: {
    description: "Terminates the specified provisioned product.",
    required: ["TerminateToken"],
  },
  UpdateConstraint: {
    description: "Updates the specified constraint.",
    required: ["Id"],
  },
  UpdatePortfolio: {
    description: "Updates the specified portfolio.",
    required: ["Id"],
  },
  UpdatePortfolioShare: {
    description: "Updates an existing portfolio share.",
    required: ["PortfolioId"],
  },
  UpdateProduct: {
    description: "Updates the specified product.",
    required: ["Id"],
  },
  UpdateProvisionedProduct: {
    description: "Requests updates to the configuration of a provisioned product.",
    required: ["UpdateToken"],
  },
  UpdateProvisionedProductProperties: {
    description: "Requests updates to the properties of a provisioned product.",
    required: ["ProvisionedProductId", "ProvisionedProductProperties", "IdempotencyToken"],
  },
  UpdateProvisioningArtifact: {
    description: "Updates a provisioning artifact for a product.",
    required: ["ProductId", "ProvisioningArtifactId"],
  },
  UpdateServiceAction: {
    description: "Updates a self-service action.",
    required: ["Id"],
  },
  UpdateTagOption: {
    description: "Updates the specified TagOption.",
    required: ["Id"],
  },
};

function defineTool(operationId: OperationId): McpTool {
  const meta = OPERATION_META[operationId];
  const inputSchema = buildInputSchema(meta.required);
  return {
    name: operationId,
    description: meta.description,
    method: "POST",
    path: operationPath(operationId),
    inputSchema,
    handler: (input: unknown, client?: ServiceCatalogClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const request = parsed as OperationRequest;
      return active.call<OperationOutput>(operationId, request);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map((operationId) => defineTool(operationId));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ServiceCatalogClient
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
