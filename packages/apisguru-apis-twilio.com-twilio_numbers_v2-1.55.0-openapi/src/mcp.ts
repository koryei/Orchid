/**
 * Semantic MCP (Model Context Protocol) server surface for the Twilio Numbers API v2.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link NumbersClient}.
 * Untrusted arguments are depth/size limited before validation so hostile
 * payloads cannot exhaust the process.
 */
import { z } from "zod";
import { NumbersClient } from "./client";
import { assertSafePayload, MAX_PAYLOAD_DEPTH } from "./security";

/** A single MCP tool exposing one Twilio Numbers operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: NumbersClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: NumbersClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: NumbersClient): Promise<unknown> => {
      assertSafePayload(args);
      return config.handler(config.inputSchema.parse(args), client);
    },
  };
}

// ---- bounded JSON helpers -------------------------------------------------

/** Deep-nesting ceiling for free-form `Attributes` documents. */
const MAX_ATTRIBUTES_DEPTH = MAX_PAYLOAD_DEPTH;
/** Leaf-value ceiling for free-form `Attributes` documents. */
const MAX_ATTRIBUTES_NODES = 1000;

/**
 * Counts the JSON depth and node count of a value, refusing anything deeper
 * than the supported nesting so a hostile payload cannot blow the stack.
 */
function inspectBounded(value: unknown): { depth: number; nodes: number } {
  let nodes = 0;
  const walk = (node: unknown, depth: number): number => {
    nodes += 1;
    if (nodes > MAX_ATTRIBUTES_NODES) {
      throw new Error(`Attributes must not contain more than ${MAX_ATTRIBUTES_NODES} values`);
    }
    if (depth > MAX_ATTRIBUTES_DEPTH) {
      throw new Error(`Attributes must not be nested deeper than ${MAX_ATTRIBUTES_DEPTH} levels`);
    }
    if (typeof node === "string" && node.length > 4096) {
      throw new Error("Attributes string values must be at most 4096 characters");
    }
    if (node === null || typeof node !== "object") {
      return depth;
    }
    let deepest = depth;
    const children: unknown[] = Array.isArray(node)
      ? (node as unknown[])
      : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      deepest = Math.max(deepest, walk(child, depth + 1));
    }
    return deepest;
  };
  const depth = walk(value, 0);
  return { depth, nodes };
}

/** Zod schema for a bounded, flat-ish JSON attribute bag. */
const jsonValue = z.unknown();
const attributes = z
  .record(z.string(), jsonValue)
  .superRefine((value, ctx) => {
    try {
      inspectBounded(value);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err instanceof Error ? err.message : "Attributes payload rejected",
      });
    }
  })
  .describe("End-user or document attributes derived from its type");

// ---- shared parameter schemas ---------------------------------------------

const sid = z.string().min(1).max(64).describe("Twilio resource SID, e.g. BUxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx");
const bundleSid = sid.describe("Bundle SID (BU...)");
const signingDocumentSid = sid.describe("Authorization document SID (PX...)");
const bulkHostingSid = sid.describe("Bulk hosted number order SID (BH...)");

const pagination = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("How many resources to return per page (default 50, max 1000)"),
  Page: z.number().int().min(0).optional().describe("Page index, used for client state"),
  PageToken: z.string().max(1024).optional().describe("Page token provided by the API"),
};

const bundleStatus = z
  .enum(["draft", "pending-review", "in-review", "twilio-rejected", "twilio-approved", "provisionally-approved"])
  .describe("Verification status of the Bundle resource");

const hostedNumberOrderStatus = z
  .enum(["received", "verified", "pending-loa", "carrier-processing", "completed", "failed", "action-required"])
  .describe("Status of the hosted number order");

const endUserType = z.enum(["individual", "business"]).describe("Type of end user");

const httpMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]).describe("HTTP method for webhook callbacks");

const createAuthorizationDocumentSchema = z
  .object({
    AddressSid: z.string().min(1).max(34).describe("Address SID (AD...) associated with the AuthorizationDocument"),
    Email: z.string().min(1).max(320).describe("Email the AuthorizationDocument will be sent to for signing"),
    ContactPhoneNumber: z.string().min(1).max(32).describe("Contact phone number of the person authorized to sign"),
    HostedNumberOrderSids: z.array(z.string().max(64)).min(1).max(100).describe("HostedNumberOrder SIDs to authorize"),
    CcEmails: z.array(z.string().max(320)).max(100).optional().describe("Email recipients informed when the document is sent and signed"),
    ContactTitle: z.string().max(128).optional().describe("Title of the person authorized to sign"),
  })
  .strict();

const createHostedNumberOrderSchema = z
  .object({
    PhoneNumber: z.string().min(1).max(32).describe("Number to host in E.164 format"),
    ContactPhoneNumber: z.string().min(1).max(32).describe("Contact phone number of the person authorized to sign"),
    AddressSid: z.string().min(1).max(34).describe("Address SID of the owner of the phone number"),
    Email: z.string().min(1).max(320).describe("Email of the owner of the phone number"),
    AccountSid: z.string().min(1).max(34).optional().describe("Subaccount to add the HostedNumberOrder to"),
    CcEmails: z.array(z.string().max(320)).max(100).optional().describe("Emails carbon copied on the LOA document"),
    ContactTitle: z.string().max(128).optional().describe("Title of the person authorized to sign"),
    FriendlyName: z.string().max(128).optional().describe("Human readable description of the resource"),
    SmsApplicationSid: z.string().min(1).max(34).optional().describe("Application SID handling inbound SMS"),
    SmsCapability: z.boolean().optional().describe("Host the SMS capability on Twilio's platform"),
    SmsFallbackMethod: httpMethod.optional().describe("HTTP method used to request SmsFallbackUrl"),
    SmsFallbackUrl: z.string().max(2048).optional().describe("URL requested when the SmsUrl request fails"),
    SmsMethod: httpMethod.optional().describe("HTTP method used to request SmsUrl"),
    SmsUrl: z.string().max(2048).optional().describe("URL requested when an SMS is received"),
    StatusCallbackMethod: httpMethod.optional().describe("Status callback HTTP method"),
    StatusCallbackUrl: z.string().max(2048).optional().describe("Status callback URL"),
  })
  .strict();

const createBundleSchema = z
  .object({
    FriendlyName: z.string().min(1).max(128).describe("String assigned to describe the resource"),
    Email: z.string().min(1).max(320).describe("Email address receiving updates when the Bundle changes status"),
    EndUserType: endUserType.optional().describe("Type of end user of the Bundle resource"),
    IsoCountry: z.string().max(2).optional().describe("ISO country code of the Bundle's phone number"),
    NumberType: z.string().max(64).optional().describe("Type of phone number of the Bundle's ownership request"),
    RegulationSid: z.string().min(1).max(34).optional().describe("Regulation SID associated with the Bundle"),
    StatusCallback: z.string().max(2048).optional().describe("URL called to inform your application of status changes"),
  })
  .strict();

const createBundleCopySchema = z
  .object({ FriendlyName: z.string().max(128).optional().describe("String assigned to describe the copied bundle") })
  .strict();

const createItemAssignmentSchema = z
  .object({ ObjectSid: z.string().min(1).max(34).describe("SID of an object bag holding the different items") })
  .strict();

const createReplaceItemsSchema = z
  .object({ FromBundleSid: z.string().min(1).max(34).describe("Source bundle SID to copy item assignments from") })
  .strict();

const createEndUserSchema = z
  .object({
    FriendlyName: z.string().min(1).max(128).describe("String assigned to describe the resource"),
    Type: endUserType,
    Attributes: attributes.optional(),
  })
  .strict();

const createSupportingDocumentSchema = z
  .object({
    FriendlyName: z.string().min(1).max(128).describe("String assigned to describe the resource"),
    Type: z.string().min(1).max(64).describe("Type of the Supporting Document"),
    Attributes: attributes.optional(),
  })
  .strict();

const updateBundleSchema = z
  .object({
    Email: z.string().max(320).optional().describe("Email address receiving updates when the Bundle changes status"),
    FriendlyName: z.string().max(128).optional().describe("String assigned to describe the resource"),
    Status: bundleStatus.optional(),
    StatusCallback: z.string().max(2048).optional().describe("URL called to inform your application of status changes"),
  })
  .strict();

const updateEndUserSchema = z
  .object({ Attributes: attributes.optional(), FriendlyName: z.string().max(128).optional().describe("Describes the resource") })
  .strict();

const updateSupportingDocumentSchema = z
  .object({ Attributes: attributes.optional(), FriendlyName: z.string().max(128).optional().describe("Describes the resource") })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_authorization_documents",
    description: "Retrieves the list of AuthorizationDocuments belonging to the account initiating the request.",
    method: "GET",
    path: "/v2/HostedNumber/AuthorizationDocuments",
    inputSchema: z
      .object({
        Email: z.string().max(320).optional().describe("Email the AuthorizationDocument will be sent to"),
        Status: z.enum(["opened", "signing", "signed", "canceled", "failed"]).optional().describe("Document status"),
        ...pagination,
      })
      .strict(),
    handler: (input, client) => client.listAuthorizationDocuments(input),
  }),
  defineTool({
    name: "create_authorization_document",
    description: "Creates an AuthorizationDocument authorizing phone number hosting on Twilio's platform.",
    method: "POST",
    path: "/v2/HostedNumber/AuthorizationDocuments",
    inputSchema: createAuthorizationDocumentSchema,
    handler: (input, client) => client.createAuthorizationDocument(input),
  }),
  defineTool({
    name: "delete_authorization_document",
    description: "Cancels an AuthorizationDocument request.",
    method: "DELETE",
    path: "/v2/HostedNumber/AuthorizationDocuments/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteAuthorizationDocument(input.Sid),
  }),
  defineTool({
    name: "fetch_authorization_document",
    description: "Fetches a specific AuthorizationDocument.",
    method: "GET",
    path: "/v2/HostedNumber/AuthorizationDocuments/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchAuthorizationDocument(input.Sid),
  }),
  defineTool({
    name: "list_dependent_hosted_number_orders",
    description: "Retrieves the list of dependent HostedNumberOrders belonging to an AuthorizationDocument.",
    method: "GET",
    path: "/v2/HostedNumber/AuthorizationDocuments/{SigningDocumentSid}/DependentHostedNumberOrders",
    inputSchema: z
      .object({
        SigningDocumentSid: signingDocumentSid,
        Status: hostedNumberOrderStatus.optional(),
        PhoneNumber: z.string().max(32).optional().describe("E.164 formatted phone number hosted by the order"),
        IncomingPhoneNumberSid: z.string().min(1).max(34).optional().describe("IncomingPhoneNumber SID (PN...)"),
        FriendlyName: z.string().max(128).optional().describe("Human readable description of this resource"),
        ...pagination,
      })
      .strict(),
    handler: (input, client) => {
      const { SigningDocumentSid, ...params } = input;
      return client.listDependentHostedNumberOrders(SigningDocumentSid, params);
    },
  }),
  defineTool({
    name: "list_hosted_number_orders",
    description: "Retrieves the list of HostedNumberOrders belonging to the account initiating the request.",
    method: "GET",
    path: "/v2/HostedNumber/Orders",
    inputSchema: z
      .object({
        Status: hostedNumberOrderStatus.optional(),
        SmsCapability: z.boolean().optional().describe("Whether the SMS capability will be hosted"),
        PhoneNumber: z.string().max(32).optional().describe("E.164 formatted hosted phone number"),
        IncomingPhoneNumberSid: z.string().min(1).max(34).optional().describe("IncomingPhoneNumber SID (PN...)"),
        FriendlyName: z.string().max(128).optional().describe("Human readable description of this resource"),
        ...pagination,
      })
      .strict(),
    handler: (input, client) => client.listHostedNumberOrders(input),
  }),
  defineTool({
    name: "create_hosted_number_order",
    description: "Hosts a phone number's capability on Twilio's platform.",
    method: "POST",
    path: "/v2/HostedNumber/Orders",
    inputSchema: createHostedNumberOrderSchema,
    handler: (input, client) => client.createHostedNumberOrder(input),
  }),
  defineTool({
    name: "fetch_bulk_hosted_number_order",
    description: "Fetches a specific BulkHostedNumberOrder.",
    method: "GET",
    path: "/v2/HostedNumber/Orders/Bulk/{BulkHostingSid}",
    inputSchema: z
      .object({
        BulkHostingSid: bulkHostingSid,
        OrderStatus: z.string().max(64).optional().describe("Order status filter"),
      })
      .strict(),
    handler: (input, client) => client.fetchBulkHostedNumberOrder(input.BulkHostingSid, { OrderStatus: input.OrderStatus }),
  }),
  defineTool({
    name: "delete_hosted_number_order",
    description: "Cancels a HostedNumberOrder, only available while the status is `received`.",
    method: "DELETE",
    path: "/v2/HostedNumber/Orders/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteHostedNumberOrder(input.Sid),
  }),
  defineTool({
    name: "fetch_hosted_number_order",
    description: "Fetches a specific HostedNumberOrder.",
    method: "GET",
    path: "/v2/HostedNumber/Orders/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchHostedNumberOrder(input.Sid),
  }),
  defineTool({
    name: "list_bundles",
    description: "Retrieves a list of all regulatory Bundles for an account.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles",
    inputSchema: z
      .object({
        Status: bundleStatus.optional(),
        FriendlyName: z.string().max(128).optional().describe("String assigned to describe the resource"),
        RegulationSid: z.string().min(1).max(34).optional().describe("Regulation SID associated with the Bundle"),
        IsoCountry: z.string().max(2).optional().describe("2-digit ISO country code"),
        NumberType: z.string().max(64).optional().describe("Type of phone number: local, mobile, national or tollfree"),
        HasValidUntilDate: z.boolean().optional().describe("Bundle is valid until a specified expiration date"),
        SortBy: z.enum(["valid-until", "date-updated"]).optional().describe("Sort key"),
        SortDirection: z.enum(["ASC", "DESC"]).optional().describe("Sort direction, defaults to DESC"),
        ValidUntilDate: z.string().max(64).optional().describe("ISO 8601 filter on valid_until_date"),
        "ValidUntilDate<": z.string().max(64).optional().describe("ISO 8601 upper bound filter on valid_until_date"),
        "ValidUntilDate>": z.string().max(64).optional().describe("ISO 8601 lower bound filter on valid_until_date"),
        ...pagination,
      })
      .strict(),
    handler: (input, client) => client.listBundles(input),
  }),
  defineTool({
    name: "create_bundle",
    description: "Creates a new regulatory compliance Bundle.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles",
    inputSchema: createBundleSchema,
    handler: (input, client) => client.createBundle(input),
  }),
  defineTool({
    name: "list_bundle_copies",
    description: "Retrieves a list of all Bundle Copies for a Bundle.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies",
    inputSchema: z.object({ BundleSid: bundleSid, ...pagination }).strict(),
    handler: (input, client) => client.listBundleCopies(input.BundleSid, input),
  }),
  defineTool({
    name: "create_bundle_copy",
    description: "Creates a copy of a Bundle, including copies of all of its items.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies",
    inputSchema: z.object({ BundleSid: bundleSid, body: createBundleCopySchema }).strict(),
    handler: (input, client) => client.createBundleCopy(input.BundleSid, input.body),
  }),
  defineTool({
    name: "list_evaluations",
    description: "Retrieves a list of Evaluations associated to the Bundle resource.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations",
    inputSchema: z.object({ BundleSid: bundleSid, ...pagination }).strict(),
    handler: (input, client) => client.listEvaluations(input.BundleSid, input),
  }),
  defineTool({
    name: "create_evaluation",
    description: "Creates an evaluation for a bundle.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations",
    inputSchema: z.object({ BundleSid: bundleSid }).strict(),
    handler: (input, client) => client.createEvaluation(input.BundleSid),
  }),
  defineTool({
    name: "fetch_evaluation",
    description: "Fetches a specific Evaluation instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations/{Sid}",
    inputSchema: z.object({ BundleSid: bundleSid, Sid: sid.describe("Evaluation SID (EL...)") }).strict(),
    handler: (input, client) => client.fetchEvaluation(input.BundleSid, input.Sid),
  }),
  defineTool({
    name: "list_item_assignments",
    description: "Retrieves a list of all Assigned Items for an account.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments",
    inputSchema: z.object({ BundleSid: bundleSid, ...pagination }).strict(),
    handler: (input, client) => client.listItemAssignments(input.BundleSid, input),
  }),
  defineTool({
    name: "create_item_assignment",
    description: "Creates a new Assigned Item on a Bundle.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments",
    inputSchema: z.object({ BundleSid: bundleSid, body: createItemAssignmentSchema }).strict(),
    handler: (input, client) => client.createItemAssignment(input.BundleSid, input.body),
  }),
  defineTool({
    name: "delete_item_assignment",
    description: "Removes an Assignment Item instance from a Bundle.",
    method: "DELETE",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}",
    inputSchema: z.object({ BundleSid: bundleSid, Sid: sid.describe("Item assignment SID (BV...)") }).strict(),
    handler: (input, client) => client.deleteItemAssignment(input.BundleSid, input.Sid),
  }),
  defineTool({
    name: "fetch_item_assignment",
    description: "Fetches a specific Assigned Item instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}",
    inputSchema: z.object({ BundleSid: bundleSid, Sid: sid.describe("Item assignment SID (BV...)") }).strict(),
    handler: (input, client) => client.fetchItemAssignment(input.BundleSid, input.Sid),
  }),
  defineTool({
    name: "create_replace_items",
    description: "Replaces all items of the target bundle with the items of the source bundle.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ReplaceItems",
    inputSchema: z.object({ BundleSid: bundleSid, body: createReplaceItemsSchema }).strict(),
    handler: (input, client) => client.createReplaceItems(input.BundleSid, input.body),
  }),
  defineTool({
    name: "delete_bundle",
    description: "Deletes a specific Bundle.",
    method: "DELETE",
    path: "/v2/RegulatoryCompliance/Bundles/{Sid}",
    inputSchema: z.object({ Sid: bundleSid }).strict(),
    handler: (input, client) => client.deleteBundle(input.Sid),
  }),
  defineTool({
    name: "fetch_bundle",
    description: "Fetches a specific Bundle instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{Sid}",
    inputSchema: z.object({ Sid: bundleSid }).strict(),
    handler: (input, client) => client.fetchBundle(input.Sid),
  }),
  defineTool({
    name: "update_bundle",
    description: "Updates a Bundle in an account.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles/{Sid}",
    inputSchema: z.object({ Sid: bundleSid, body: updateBundleSchema }).strict(),
    handler: (input, client) => client.updateBundle(input.Sid, input.body),
  }),
  defineTool({
    name: "list_end_user_types",
    description: "Retrieves a list of all End-User Types.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/EndUserTypes",
    inputSchema: z.object({ ...pagination }).strict(),
    handler: (input, client) => client.listEndUserTypes(input),
  }),
  defineTool({
    name: "fetch_end_user_type",
    description: "Fetches a specific End-User Type instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/EndUserTypes/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchEndUserType(input.Sid),
  }),
  defineTool({
    name: "list_end_users",
    description: "Retrieves a list of all End Users for an account.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/EndUsers",
    inputSchema: z.object({ ...pagination }).strict(),
    handler: (input, client) => client.listEndUsers(input),
  }),
  defineTool({
    name: "create_end_user",
    description: "Creates a new End User.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/EndUsers",
    inputSchema: createEndUserSchema,
    handler: (input, client) => client.createEndUser(input),
  }),
  defineTool({
    name: "delete_end_user",
    description: "Deletes a specific End User.",
    method: "DELETE",
    path: "/v2/RegulatoryCompliance/EndUsers/{Sid}",
    inputSchema: z.object({ Sid: sid.describe("End User SID (IT...)") }).strict(),
    handler: (input, client) => client.deleteEndUser(input.Sid),
  }),
  defineTool({
    name: "fetch_end_user",
    description: "Fetches a specific End User instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/EndUsers/{Sid}",
    inputSchema: z.object({ Sid: sid.describe("End User SID (IT...)") }).strict(),
    handler: (input, client) => client.fetchEndUser(input.Sid),
  }),
  defineTool({
    name: "update_end_user",
    description: "Updates an existing End User.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/EndUsers/{Sid}",
    inputSchema: z.object({ Sid: sid.describe("End User SID (IT...)"), body: updateEndUserSchema }).strict(),
    handler: (input, client) => client.updateEndUser(input.Sid, input.body),
  }),
  defineTool({
    name: "list_regulations",
    description: "Retrieves a list of all Regulations.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Regulations",
    inputSchema: z
      .object({
        EndUserType: endUserType.optional().describe("Type of End User the regulation requires"),
        IsoCountry: z.string().max(2).optional().describe("ISO country code of the phone number's country"),
        NumberType: z.string().max(64).optional().describe("Type of phone number restricted by the regulation"),
        ...pagination,
      })
      .strict(),
    handler: (input, client) => client.listRegulations(input),
  }),
  defineTool({
    name: "fetch_regulation",
    description: "Fetches a specific Regulation instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/Regulations/{Sid}",
    inputSchema: z.object({ Sid: sid.describe("Regulation SID (RN...)") }).strict(),
    handler: (input, client) => client.fetchRegulation(input.Sid),
  }),
  defineTool({
    name: "list_supporting_document_types",
    description: "Retrieves a list of all Supporting Document Types.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/SupportingDocumentTypes",
    inputSchema: z.object({ ...pagination }).strict(),
    handler: (input, client) => client.listSupportingDocumentTypes(input),
  }),
  defineTool({
    name: "fetch_supporting_document_type",
    description: "Fetches a specific Supporting Document Type instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/SupportingDocumentTypes/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchSupportingDocumentType(input.Sid),
  }),
  defineTool({
    name: "list_supporting_documents",
    description: "Retrieves a list of all Supporting Documents for an account.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/SupportingDocuments",
    inputSchema: z.object({ ...pagination }).strict(),
    handler: (input, client) => client.listSupportingDocuments(input),
  }),
  defineTool({
    name: "create_supporting_document",
    description: "Creates a new Supporting Document.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/SupportingDocuments",
    inputSchema: createSupportingDocumentSchema,
    handler: (input, client) => client.createSupportingDocument(input),
  }),
  defineTool({
    name: "delete_supporting_document",
    description: "Deletes a specific Supporting Document.",
    method: "DELETE",
    path: "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}",
    inputSchema: z.object({ Sid: sid.describe("Supporting Document SID (RD...)") }).strict(),
    handler: (input, client) => client.deleteSupportingDocument(input.Sid),
  }),
  defineTool({
    name: "fetch_supporting_document",
    description: "Fetches a specific Supporting Document instance.",
    method: "GET",
    path: "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}",
    inputSchema: z.object({ Sid: sid.describe("Supporting Document SID (RD...)") }).strict(),
    handler: (input, client) => client.fetchSupportingDocument(input.Sid),
  }),
  defineTool({
    name: "update_supporting_document",
    description: "Updates an existing Supporting Document.",
    method: "POST",
    path: "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}",
    inputSchema: z.object({ Sid: sid.describe("Supporting Document SID (RD...)"), body: updateSupportingDocumentSchema }).strict(),
    handler: (input, client) => client.updateSupportingDocument(input.Sid, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** In-flight authorization refresh shared by concurrent callers. */
let refreshInFlight: Promise<string | undefined> | null = null;

/**
 * Single-flight Authorization refresh: concurrent callers await the same
 * promise instead of each minting a new token, so a token can neither race nor
 * be replayed after it was rotated.
 */
export function refreshAuthorizationOnce(
  supplier: () => Promise<string | undefined> | string | undefined
): Promise<string | undefined> {
  if (refreshInFlight === null) {
    refreshInFlight = Promise.resolve()
      .then(() => supplier())
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: NumbersClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
