/**
 * Semantic MCP server for AWS Telco Network Builder (2008-10-21).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { TnbClient, type JsonObject } from "./client";

const vnfPkgIdSchema = z
  .string()
  .regex(/^fp-[a-f0-9]{17}$/)
  .describe("Function package ID, for example fp-0123456789abcdef0.");

const nsdInfoIdSchema = z
  .string()
  .regex(/^np-[a-f0-9]{17}$/)
  .describe("Network service descriptor (network package) ID, for example np-0123456789abcdef0.");

const nsInstanceIdSchema = z
  .string()
  .regex(/^ni-[a-f0-9]{17}$/)
  .describe("Network instance ID, for example ni-0123456789abcdef0.");

const nsLcmOpOccIdSchema = z
  .string()
  .regex(/^no-[a-f0-9]{17}$/)
  .describe("Network operation occurrence ID, for example no-0123456789abcdef0.");

const vnfInstanceIdSchema = z
  .string()
  .regex(/^fi-[a-f0-9]{17}$/)
  .describe("Network function instance ID, for example fi-0123456789abcdef0.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws:tnb:[a-z0-9-]+:[^:]*:.*$/)
  .describe("AWS TNB resource ARN, for example arn:aws:tnb:us-east-1:123456789012:function-package/fp-0123456789abcdef0.");

const tagValueSchema = z.string().max(256).describe("Tag value, up to 256 characters.");

const tagMapSchema = z
  .record(z.string().min(1).max(128), tagValueSchema)
  .describe("Tag map: label key to an optional value, at most 200 entries.");

const operationalStateSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("Operational state of the package or descriptor.");

const paginationSchema = {
  max_results: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results to include in the response."),
  nextpage_opaque_marker: z
    .string()
    .optional()
    .describe("Token for the next page of results."),
  maxResults: z.string().optional().describe("Pagination limit."),
  nextToken: z.string().optional().describe("Pagination token."),
};

const packageContentSchema = {
  file: z.string().describe("Package file content, base64 encoded CSAR archive."),
  contentType: z
    .enum(["application/zip"])
    .optional()
    .describe("Package content type; defaults to application/zip."),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TnbClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: TnbClient) => Promise<unknown>;
}

let sharedClient: TnbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TnbClient {
  if (sharedClient === null) {
    sharedClient = new TnbClient();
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
    handler: (input: unknown, client?: TnbClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelSolNetworkOperation",
    description: "Cancels a network operation that is running against a network instance.",
    method: "POST",
    path: "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}/cancel",
    inputSchema: z.object({ nsLcmOpOccId: nsLcmOpOccIdSchema }),
    handler: (input, client) => client.cancelSolNetworkOperation(input),
  }),
  defineTool({
    name: "CreateSolFunctionPackage",
    description: "Creates an empty function package container that CSAR content is uploaded into.",
    method: "POST",
    path: "/sol/vnfpkgm/v1/vnf_packages",
    inputSchema: z.object({ tags: tagMapSchema.optional() }),
    handler: (input, client) => client.createSolFunctionPackage(input),
  }),
  defineTool({
    name: "ListSolFunctionPackages",
    description: "Lists information about the function packages in the account.",
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages",
    inputSchema: z.object({ ...paginationSchema }),
    handler: (input, client) => client.listSolFunctionPackages(input),
  }),
  defineTool({
    name: "CreateSolNetworkInstance",
    description: "Creates a network instance from a network package.",
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances",
    inputSchema: z.object({
      nsName: z.string().min(1).max(100).describe("Network instance name."),
      nsdInfoId: nsdInfoIdSchema,
      nsDescription: z
        .string()
        .max(255)
        .optional()
        .describe("Network instance description, up to 255 characters."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createSolNetworkInstance(input),
  }),
  defineTool({
    name: "ListSolNetworkInstances",
    description: "Lists the network instances created in the account.",
    method: "GET",
    path: "/sol/nslcm/v1/ns_instances",
    inputSchema: z.object({ ...paginationSchema }),
    handler: (input, client) => client.listSolNetworkInstances(input),
  }),
  defineTool({
    name: "CreateSolNetworkPackage",
    description: "Creates an empty network package container that NSD content is uploaded into.",
    method: "POST",
    path: "/sol/nsd/v1/ns_descriptors",
    inputSchema: z.object({ tags: tagMapSchema.optional() }),
    handler: (input, client) => client.createSolNetworkPackage(input),
  }),
  defineTool({
    name: "ListSolNetworkPackages",
    description: "Lists the network packages in the account.",
    method: "GET",
    path: "/sol/nsd/v1/ns_descriptors",
    inputSchema: z.object({ ...paginationSchema }),
    handler: (input, client) => client.listSolNetworkPackages(input),
  }),
  defineTool({
    name: "DeleteSolFunctionPackage",
    description: "Deletes a disabled function package.",
    method: "DELETE",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}",
    inputSchema: z.object({ vnfPkgId: vnfPkgIdSchema }),
    handler: (input, client) => client.deleteSolFunctionPackage(input),
  }),
  defineTool({
    name: "GetSolFunctionPackage",
    description: "Gets the details of one function package, including its operational state.",
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}",
    inputSchema: z.object({ vnfPkgId: vnfPkgIdSchema }),
    handler: (input, client) => client.getSolFunctionPackage(input),
  }),
  defineTool({
    name: "UpdateSolFunctionPackage",
    description: "Updates the operational state of a function package.",
    method: "PATCH",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}",
    inputSchema: z.object({
      vnfPkgId: vnfPkgIdSchema,
      operationalState: operationalStateSchema,
    }),
    handler: (input, client) => client.updateSolFunctionPackage(input),
  }),
  defineTool({
    name: "DeleteSolNetworkInstance",
    description: "Deletes a stopped or terminated network instance.",
    method: "DELETE",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}",
    inputSchema: z.object({ nsInstanceId: nsInstanceIdSchema }),
    handler: (input, client) => client.deleteSolNetworkInstance(input),
  }),
  defineTool({
    name: "GetSolNetworkInstance",
    description: "Gets the details of a network instance.",
    method: "GET",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}",
    inputSchema: z.object({ nsInstanceId: nsInstanceIdSchema }),
    handler: (input, client) => client.getSolNetworkInstance(input),
  }),
  defineTool({
    name: "DeleteSolNetworkPackage",
    description: "Deletes a disabled network package.",
    method: "DELETE",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}",
    inputSchema: z.object({ nsdInfoId: nsdInfoIdSchema }),
    handler: (input, client) => client.deleteSolNetworkPackage(input),
  }),
  defineTool({
    name: "GetSolNetworkPackage",
    description: "Gets the details of a network package.",
    method: "GET",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}",
    inputSchema: z.object({ nsdInfoId: nsdInfoIdSchema }),
    handler: (input, client) => client.getSolNetworkPackage(input),
  }),
  defineTool({
    name: "UpdateSolNetworkPackage",
    description: "Updates the operational state of a network package.",
    method: "PATCH",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}",
    inputSchema: z.object({
      nsdInfoId: nsdInfoIdSchema,
      nsdOperationalState: operationalStateSchema,
    }),
    handler: (input, client) => client.updateSolNetworkPackage(input),
  }),
  defineTool({
    name: "GetSolFunctionInstance",
    description: "Gets the details of a network function instance, including its instantiation state.",
    method: "GET",
    path: "/sol/vnflcm/v1/vnf_instances/{vnfInstanceId}",
    inputSchema: z.object({ vnfInstanceId: vnfInstanceIdSchema }),
    handler: (input, client) => client.getSolFunctionInstance(input),
  }),
  defineTool({
    name: "GetSolFunctionPackageContent",
    description: "Gets the CSAR contents of a function package.",
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content#Accept",
    inputSchema: z.object({
      vnfPkgId: vnfPkgIdSchema,
      Accept: z.enum(["application/zip"]).describe("Format of the package to download."),
    }),
    handler: (input, client) => client.getSolFunctionPackageContent(input),
  }),
  defineTool({
    name: "GetSolFunctionPackageDescriptor",
    description: "Gets the TOSCA function package descriptor inside a function package.",
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/vnfd#Accept",
    inputSchema: z.object({
      vnfPkgId: vnfPkgIdSchema,
      Accept: z.enum(["text/plain"]).describe("MIME type the client understands."),
    }),
    handler: (input, client) => client.getSolFunctionPackageDescriptor(input),
  }),
  defineTool({
    name: "GetSolNetworkOperation",
    description: "Gets the details of a network operation, including its tasks and their status.",
    method: "GET",
    path: "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}",
    inputSchema: z.object({ nsLcmOpOccId: nsLcmOpOccIdSchema }),
    handler: (input, client) => client.getSolNetworkOperation(input),
  }),
  defineTool({
    name: "GetSolNetworkPackageContent",
    description: "Gets the CSAR contents of a network package.",
    method: "GET",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content#Accept",
    inputSchema: z.object({
      nsdInfoId: nsdInfoIdSchema,
      Accept: z.enum(["application/zip"]).describe("Format of the package to download."),
    }),
    handler: (input, client) => client.getSolNetworkPackageContent(input),
  }),
  defineTool({
    name: "GetSolNetworkPackageDescriptor",
    description: "Gets the network service descriptor content of a network package.",
    method: "GET",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd",
    inputSchema: z.object({ nsdInfoId: nsdInfoIdSchema }),
    handler: (input, client) => client.getSolNetworkPackageDescriptor(input),
  }),
  defineTool({
    name: "InstantiateSolNetworkInstance",
    description: "Instantiates a network instance, starting a network operation.",
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}/instantiate",
    inputSchema: z.object({
      nsInstanceId: nsInstanceIdSchema,
      additionalParamsForNs: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Values for the configurable properties declared in the descriptor."),
      tags: tagMapSchema.optional(),
      dry_run: z
        .boolean()
        .optional()
        .describe("Check permissions without performing the action."),
    }),
    handler: (input, client) => client.instantiateSolNetworkInstance(input),
  }),
  defineTool({
    name: "ListSolFunctionInstances",
    description: "Lists the network function instances in the account.",
    method: "GET",
    path: "/sol/vnflcm/v1/vnf_instances",
    inputSchema: z.object({ ...paginationSchema }),
    handler: (input, client) => client.listSolFunctionInstances(input),
  }),
  defineTool({
    name: "ListSolNetworkOperations",
    description: "Lists network operation occurrences with their start time and status.",
    method: "GET",
    path: "/sol/nslcm/v1/ns_lcm_op_occs",
    inputSchema: z.object({ ...paginationSchema }),
    handler: (input, client) => client.listSolNetworkOperations(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to an AWS TNB resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags an AWS TNB resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "PutSolFunctionPackageContent",
    description: "Uploads CSAR content into a function package.",
    method: "PUT",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content",
    inputSchema: z.object({ vnfPkgId: vnfPkgIdSchema, ...packageContentSchema }),
    handler: (input, client) => client.putSolFunctionPackageContent(input),
  }),
  defineTool({
    name: "PutSolNetworkPackageContent",
    description: "Uploads CSAR content into a network package.",
    method: "PUT",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content",
    inputSchema: z.object({ nsdInfoId: nsdInfoIdSchema, ...packageContentSchema }),
    handler: (input, client) => client.putSolNetworkPackageContent(input),
  }),
  defineTool({
    name: "TerminateSolNetworkInstance",
    description: "Terminates a network instance; it must be terminated before deletion.",
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}/terminate",
    inputSchema: z.object({ nsInstanceId: nsInstanceIdSchema, tags: tagMapSchema.optional() }),
    handler: (input, client) => client.terminateSolNetworkInstance(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from an AWS TNB resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(200).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateSolNetworkInstance",
    description: "Updates a network instance's network function information or configuration.",
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}/update",
    inputSchema: z.object({
      nsInstanceId: nsInstanceIdSchema,
      updateType: z.enum(["MODIFY_VNF_INFORMATION"]).describe("The type of update."),
      modifyVnfInfoData: z
        .object({
          vnfInstanceId: vnfInstanceIdSchema,
          vnfConfigurableProperties: z.record(z.string(), z.unknown()).optional(),
        })
        .optional()
        .describe("Network function parameters and configurable properties to modify."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.updateSolNetworkInstance(input),
  }),
  defineTool({
    name: "ValidateSolFunctionPackageContent",
    description: "Validates function package content as a dry run before uploading it.",
    method: "PUT",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content/validate",
    inputSchema: z.object({ vnfPkgId: vnfPkgIdSchema, ...packageContentSchema }),
    handler: (input, client) => client.validateSolFunctionPackageContent(input),
  }),
  defineTool({
    name: "ValidateSolNetworkPackageContent",
    description: "Validates network package content as a dry run before uploading it.",
    method: "PUT",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content/validate",
    inputSchema: z.object({ nsdInfoId: nsdInfoIdSchema, ...packageContentSchema }),
    handler: (input, client) => client.validateSolNetworkPackageContent(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: TnbClient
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
