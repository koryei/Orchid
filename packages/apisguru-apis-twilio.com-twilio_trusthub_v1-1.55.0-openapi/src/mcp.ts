/**
 * Semantic MCP server for the Twilio Trusthub v1 REST API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TrusthubClient}.
 */
import { z } from "zod";
import { TrusthubClient, type ClientConfig, type JsonValue } from "./client.js";

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const pageShape = {
  pageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page. Default 50, maximum 1000."),
  page: z.number().int().min(0).optional().describe("The page index. This value is simply for client state."),
  pageToken: z.string().optional().describe("The page token, provided by the API."),
};

const sid = z.string().min(1).describe("The unique string that identifies the resource (e.g. 'BUxxxx').");
const customerProfileSid = z
  .string()
  .regex(/^BU[0-9a-fA-F]{32}$/)
  .describe("The unique string that identifies the Customer Profile resource.");
const trustProductSid = z
  .string()
  .regex(/^BU[0-9a-fA-F]{32}$/)
  .describe("The unique string that identifies the Trust Product resource.");
const primaryProfileSid = z
  .string()
  .regex(/^BU[0-9a-fA-F]{32}$/)
  .describe("The unique SID of the Primary Customer Profile used as parent.");
const policySid = z
  .string()
  .regex(/^RN[0-9a-fA-F]{32}$/)
  .describe("The unique string of a policy associated with the resource.");
const attributes = jsonValueSchema
  .optional()
  .describe("The set of parameters that are the attributes of the resource, derived from its type.");
const statusCallback = z.string().optional().describe("The URL we call to inform your application of status changes.");
const statusEnum = z
  .enum(["draft", "pending-review", "in-review", "twilio-rejected", "twilio-approved"])
  .describe("The verification status of the resource.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TrusthubClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface PageInput {
  readonly pageSize?: number;
  readonly page?: number;
  readonly pageToken?: string;
}

function pageOf(input: PageInput): PageInput {
  return { pageSize: input.pageSize, page: input.page, pageToken: input.pageToken };
}

interface AssignmentPageInput extends PageInput {
  readonly channelEndpointSid?: string;
  readonly channelEndpointSids?: string;
}

interface ChannelEndpointAssignmentInput {
  readonly channelEndpointType: string;
  readonly channelEndpointSid: string;
}

interface EntityAssignmentInput {
  readonly objectSid: string;
}

interface EvaluationInput {
  readonly policySid: string;
}

interface ProfileBodyInput {
  readonly friendlyName: string;
  readonly email: string;
  readonly policySid: string;
  readonly statusCallback?: string;
}

const profileCreateSchema = z
  .object({
    friendlyName: z.string().min(1).describe("The string that you assigned to describe the resource."),
    email: z.string().email().describe("The email address that receives updates when the resource changes status."),
    policySid,
    statusCallback,
  })
  .strict();

const profileUpdateShape = {
  email: z.string().email().optional().describe("The email address that receives status updates."),
  friendlyName: z.string().optional().describe("The string that you assigned to describe the resource."),
  status: statusEnum.optional(),
  statusCallback,
};

const profileListShape = {
  status: statusEnum.optional(),
  friendlyName: z.string().optional().describe("The string that you assigned to describe the resource."),
  policySid: policySid.optional(),
  ...pageShape,
};

const assignmentPageSchema = z
  .object({
    channelEndpointSid: z.string().optional().describe("The SID of a channel endpoint."),
    channelEndpointSids: z.string().optional().describe("Comma separated list of channel endpoint SIDs."),
    ...pageShape,
  })
  .strict();

const channelEndpointAssignmentSchema = z
  .object({
    channelEndpointType: z.string().min(1).describe("The type of channel endpoint, e.g. phone-number."),
    channelEndpointSid: z.string().min(1).describe("The SID of a channel endpoint."),
  })
  .strict();

const entityAssignmentSchema = z.object({ objectSid: z.string().min(1) }).strict();
const evaluationSchema = z.object({ policySid }).strict();

const complianceRegistrationSchema = z
  .object({
    endUserType: z.enum(["Individual", "Business"]).describe("The type of End User the regulation requires."),
    phoneNumberType: z
      .enum(["local", "national", "mobile", "toll-free"])
      .describe("The type of phone number of the Bundle's ownership request."),
    addressCity: z.string().optional(),
    addressCountryCode: z.string().optional(),
    addressPostalCode: z.string().optional(),
    addressStreet: z.string().optional(),
    addressStreetSecondary: z.string().optional(),
    addressSubdivision: z.string().optional(),
    acceptedNotificationReceipt: z.boolean().optional(),
    authorizedRepresentative1DateOfBirth: z.string().optional(),
    authorizedRepresentative1Email: z.string().optional(),
    authorizedRepresentative1FirstName: z.string().optional(),
    authorizedRepresentative1LastName: z.string().optional(),
    authorizedRepresentative1Phone: z.string().optional(),
    businessIdentityType: z
      .enum(["direct_customer", "isv_reseller_or_partner", "unknown"])
      .optional()
      .describe("The type of business identity."),
    businessLegalName: z.string().optional(),
    businessRegistrationAuthority: z.enum(["UK:CRN", "US:EIN", "CA:CBN", "AU:ACN", "Other"]).optional(),
    businessRegistrationNumber: z.string().optional(),
    businessWebsiteUrl: z.string().optional(),
    dateOfBirth: z.string().optional(),
    emergencyAddressCity: z.string().optional(),
    emergencyAddressCountryCode: z.string().optional(),
    emergencyAddressPostalCode: z.string().optional(),
    emergencyAddressStreet: z.string().optional(),
    emergencyAddressStreetSecondary: z.string().optional(),
    emergencyAddressSubdivision: z.string().optional(),
    file: z.string().optional().describe("The verification document to upload."),
    fileName: z.string().optional().describe("The name of the verification document to upload."),
    firstName: z.string().optional(),
    friendlyName: z.string().optional(),
    individualEmail: z.string().optional(),
    individualPhone: z.string().optional(),
    isIsvEmbed: z.boolean().optional(),
    lastName: z.string().optional(),
    notificationEmail: z.string().optional(),
    useAddressAsEmergencyAddress: z.boolean().optional(),
  })
  .strict();

const tollfreeInquirySchema = z
  .object({
    tollfreePhoneNumber: z.string().min(1).describe("The Tollfree phone number to be verified."),
    notificationEmail: z.string().email().describe("The email address to receive the verification result."),
    additionalInformation: z.string().optional(),
    businessCity: z.string().optional(),
    businessContactEmail: z.string().optional(),
    businessContactFirstName: z.string().optional(),
    businessContactLastName: z.string().optional(),
    businessContactPhone: z.string().optional(),
    businessCountry: z.string().optional(),
    businessName: z.string().optional(),
    businessPostalCode: z.string().optional(),
    businessStateProvinceRegion: z.string().optional(),
    businessStreetAddress: z.string().optional(),
    businessStreetAddress2: z.string().optional(),
    businessWebsite: z.string().optional(),
    messageVolume: z.string().optional(),
    optInImageUrls: z.array(z.string()).optional().describe("Links to images showing the opt-in workflow."),
    optInType: z.enum(["VERBAL", "WEB_FORM", "PAPER_FORM", "VIA_TEXT", "MOBILE_QR_CODE"]).optional(),
    productionMessageSample: z.string().optional(),
    useCaseCategories: z.array(z.string()).optional(),
    useCaseSummary: z.string().optional(),
  })
  .strict();

type ComplianceRegistrationInput = z.infer<typeof complianceRegistrationSchema>;
type TollfreeInquiryInput = z.infer<typeof tollfreeInquirySchema>;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "trusthub_CreateComplianceInquiry",
    description: "Create a new Compliance Inquiry for the authenticated account to start an embedded session.",
    method: "POST",
    path: "/v1/ComplianceInquiries/Customers/Initialize",
    operationId: "CreateComplianceInquiry",
    inputSchema: z
      .object({
        primaryProfileSid,
        notificationEmail: z
          .string()
          .email()
          .optional()
          .describe("The email address that approval status updates will be sent to."),
      })
      .strict(),
    handler: (input: { primaryProfileSid: string; notificationEmail?: string }, { client }) =>
      client.createComplianceInquiry({
        PrimaryProfileSid: input.primaryProfileSid,
        NotificationEmail: input.notificationEmail,
      }),
  }),
  defineTool({
    name: "trusthub_UpdateComplianceInquiry",
    description: "Resume an expired Compliance Inquiry, or re-open a rejected one for editing.",
    method: "POST",
    path: "/v1/ComplianceInquiries/Customers/{CustomerId}/Initialize",
    operationId: "UpdateComplianceInquiry",
    inputSchema: z
      .object({
        customerId: z
          .string()
          .min(1)
          .describe("The CustomerId matching the Customer Profile/Compliance Inquiry to resume."),
        primaryProfileSid: primaryProfileSid.optional(),
      })
      .strict(),
    handler: (input: { customerId: string; primaryProfileSid?: string }, { client }) =>
      client.updateComplianceInquiry(input.customerId, { PrimaryProfileSid: input.primaryProfileSid }),
  }),
  defineTool({
    name: "trusthub_CreateComplianceRegistration",
    description: "Create a new GB Compliance Registration Inquiry for the authenticated account.",
    method: "POST",
    path: "/v1/ComplianceInquiries/Registration/RegulatoryCompliance/GB/Initialize",
    operationId: "CreateComplianceRegistration",
    inputSchema: complianceRegistrationSchema,
    handler: (input: ComplianceRegistrationInput, { client }) =>
      client.createComplianceRegistration({
        EndUserType: input.endUserType,
        PhoneNumberType: input.phoneNumberType,
        AddressCity: input.addressCity,
        AddressCountryCode: input.addressCountryCode,
        AddressPostalCode: input.addressPostalCode,
        AddressStreet: input.addressStreet,
        AddressStreetSecondary: input.addressStreetSecondary,
        AddressSubdivision: input.addressSubdivision,
        AcceptedNotificationReceipt: input.acceptedNotificationReceipt,
        AuthorizedRepresentative1DateOfBirth: input.authorizedRepresentative1DateOfBirth,
        AuthorizedRepresentative1Email: input.authorizedRepresentative1Email,
        AuthorizedRepresentative1FirstName: input.authorizedRepresentative1FirstName,
        AuthorizedRepresentative1LastName: input.authorizedRepresentative1LastName,
        AuthorizedRepresentative1Phone: input.authorizedRepresentative1Phone,
        BusinessIdentityType: input.businessIdentityType,
        BusinessLegalName: input.businessLegalName,
        BusinessRegistrationAuthority: input.businessRegistrationAuthority,
        BusinessRegistrationNumber: input.businessRegistrationNumber,
        BusinessWebsiteUrl: input.businessWebsiteUrl,
        DateOfBirth: input.dateOfBirth,
        EmergencyAddressCity: input.emergencyAddressCity,
        EmergencyAddressCountryCode: input.emergencyAddressCountryCode,
        EmergencyAddressPostalCode: input.emergencyAddressPostalCode,
        EmergencyAddressStreet: input.emergencyAddressStreet,
        EmergencyAddressStreetSecondary: input.emergencyAddressStreetSecondary,
        EmergencyAddressSubdivision: input.emergencyAddressSubdivision,
        File: input.file,
        FileName: input.fileName,
        FirstName: input.firstName,
        FriendlyName: input.friendlyName,
        IndividualEmail: input.individualEmail,
        IndividualPhone: input.individualPhone,
        IsIsvEmbed: input.isIsvEmbed,
        LastName: input.lastName,
        NotificationEmail: input.notificationEmail,
        UseAddressAsEmergencyAddress: input.useAddressAsEmergencyAddress,
      }),
  }),
  defineTool({
    name: "trusthub_CreateComplianceTollfreeInquiry",
    description: "Create a new Compliance Tollfree Verification Inquiry for the authenticated account.",
    method: "POST",
    path: "/v1/ComplianceInquiries/Tollfree/Initialize",
    operationId: "CreateComplianceTollfreeInquiry",
    inputSchema: tollfreeInquirySchema,
    handler: (input: TollfreeInquiryInput, { client }) =>
      client.createComplianceTollfreeInquiry({
        TollfreePhoneNumber: input.tollfreePhoneNumber,
        NotificationEmail: input.notificationEmail,
        AdditionalInformation: input.additionalInformation,
        BusinessCity: input.businessCity,
        BusinessContactEmail: input.businessContactEmail,
        BusinessContactFirstName: input.businessContactFirstName,
        BusinessContactLastName: input.businessContactLastName,
        BusinessContactPhone: input.businessContactPhone,
        BusinessCountry: input.businessCountry,
        BusinessName: input.businessName,
        BusinessPostalCode: input.businessPostalCode,
        BusinessStateProvinceRegion: input.businessStateProvinceRegion,
        BusinessStreetAddress: input.businessStreetAddress,
        BusinessStreetAddress2: input.businessStreetAddress2,
        BusinessWebsite: input.businessWebsite,
        MessageVolume: input.messageVolume,
        OptInImageUrls: input.optInImageUrls,
        OptInType: input.optInType,
        ProductionMessageSample: input.productionMessageSample,
        UseCaseCategories: input.useCaseCategories,
        UseCaseSummary: input.useCaseSummary,
      }),
  }),
  defineTool({
    name: "trusthub_ListCustomerProfile",
    description: "Retrieve a list of all Customer Profiles for an account.",
    method: "GET",
    path: "/v1/CustomerProfiles",
    operationId: "ListCustomerProfile",
    inputSchema: z.object(profileListShape).strict(),
    handler: (
      input: {
        status?: "draft" | "pending-review" | "in-review" | "twilio-rejected" | "twilio-approved";
        friendlyName?: string;
        policySid?: string;
      } & PageInput,
      { client }
    ) =>
      client.listCustomerProfile({
        status: input.status,
        friendlyName: input.friendlyName,
        policySid: input.policySid,
        ...pageOf(input),
      }),
  }),
  defineTool({
    name: "trusthub_CreateCustomerProfile",
    description: "Create a new Customer Profile.",
    method: "POST",
    path: "/v1/CustomerProfiles",
    operationId: "CreateCustomerProfile",
    inputSchema: profileCreateSchema,
    handler: (input: ProfileBodyInput, { client }) =>
      client.createCustomerProfile({
        FriendlyName: input.friendlyName,
        Email: input.email,
        PolicySid: input.policySid,
        StatusCallback: input.statusCallback,
      }),
  }),
  defineTool({
    name: "trusthub_ListCustomerProfileChannelEndpointAssignment",
    description: "Retrieve a list of all channel endpoint assignments for a Customer Profile.",
    method: "GET",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments",
    operationId: "ListCustomerProfileChannelEndpointAssignment",
    inputSchema: z.object({ customerProfileSid, ...assignmentPageSchema.shape }).strict(),
    handler: (input: { customerProfileSid: string } & AssignmentPageInput, { client }) =>
      client.listCustomerProfileChannelEndpointAssignment(input.customerProfileSid, {
        channelEndpointSid: input.channelEndpointSid,
        channelEndpointSids: input.channelEndpointSids,
        ...pageOf(input),
      }),
  }),
  defineTool({
    name: "trusthub_CreateCustomerProfileChannelEndpointAssignment",
    description: "Create a new channel endpoint assignment for a Customer Profile.",
    method: "POST",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments",
    operationId: "CreateCustomerProfileChannelEndpointAssignment",
    inputSchema: z.object({ customerProfileSid, ...channelEndpointAssignmentSchema.shape }).strict(),
    handler: (input: { customerProfileSid: string } & ChannelEndpointAssignmentInput, { client }) =>
      client.createCustomerProfileChannelEndpointAssignment(input.customerProfileSid, {
        ChannelEndpointType: input.channelEndpointType,
        ChannelEndpointSid: input.channelEndpointSid,
      }),
  }),
  defineTool({
    name: "trusthub_DeleteCustomerProfileChannelEndpointAssignment",
    description: "Remove a channel endpoint assignment from a Customer Profile.",
    method: "DELETE",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}",
    operationId: "DeleteCustomerProfileChannelEndpointAssignment",
    inputSchema: z.object({ customerProfileSid, sid }).strict(),
    handler: (input: { customerProfileSid: string; sid: string }, { client }) =>
      client.deleteCustomerProfileChannelEndpointAssignment(input.customerProfileSid, input.sid),
  }),
  defineTool({
    name: "trusthub_FetchCustomerProfileChannelEndpointAssignment",
    description: "Fetch a specific channel endpoint assignment of a Customer Profile.",
    method: "GET",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}",
    operationId: "FetchCustomerProfileChannelEndpointAssignment",
    inputSchema: z.object({ customerProfileSid, sid }).strict(),
    handler: (input: { customerProfileSid: string; sid: string }, { client }) =>
      client.fetchCustomerProfileChannelEndpointAssignment(input.customerProfileSid, input.sid),
  }),
  defineTool({
    name: "trusthub_ListCustomerProfileEntityAssignment",
    description: "Retrieve a list of all entity assignments for a Customer Profile.",
    method: "GET",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments",
    operationId: "ListCustomerProfileEntityAssignment",
    inputSchema: z.object({ customerProfileSid, ...pageShape }).strict(),
    handler: (input: { customerProfileSid: string } & PageInput, { client }) =>
      client.listCustomerProfileEntityAssignment(input.customerProfileSid, pageOf(input)),
  }),
  defineTool({
    name: "trusthub_CreateCustomerProfileEntityAssignment",
    description: "Create a new entity assignment for a Customer Profile.",
    method: "POST",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments",
    operationId: "CreateCustomerProfileEntityAssignment",
    inputSchema: z.object({ customerProfileSid, ...entityAssignmentSchema.shape }).strict(),
    handler: (input: { customerProfileSid: string } & EntityAssignmentInput, { client }) =>
      client.createCustomerProfileEntityAssignment(input.customerProfileSid, { ObjectSid: input.objectSid }),
  }),
  defineTool({
    name: "trusthub_DeleteCustomerProfileEntityAssignment",
    description: "Remove an entity assignment from a Customer Profile.",
    method: "DELETE",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}",
    operationId: "DeleteCustomerProfileEntityAssignment",
    inputSchema: z.object({ customerProfileSid, sid }).strict(),
    handler: (input: { customerProfileSid: string; sid: string }, { client }) =>
      client.deleteCustomerProfileEntityAssignment(input.customerProfileSid, input.sid),
  }),
  defineTool({
    name: "trusthub_FetchCustomerProfileEntityAssignment",
    description: "Fetch a specific entity assignment of a Customer Profile.",
    method: "GET",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}",
    operationId: "FetchCustomerProfileEntityAssignment",
    inputSchema: z.object({ customerProfileSid, sid }).strict(),
    handler: (input: { customerProfileSid: string; sid: string }, { client }) =>
      client.fetchCustomerProfileEntityAssignment(input.customerProfileSid, input.sid),
  }),
  defineTool({
    name: "trusthub_ListCustomerProfileEvaluation",
    description: "Retrieve a list of Evaluations associated with a Customer Profile.",
    method: "GET",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations",
    operationId: "ListCustomerProfileEvaluation",
    inputSchema: z.object({ customerProfileSid, ...pageShape }).strict(),
    handler: (input: { customerProfileSid: string } & PageInput, { client }) =>
      client.listCustomerProfileEvaluation(input.customerProfileSid, pageOf(input)),
  }),
  defineTool({
    name: "trusthub_CreateCustomerProfileEvaluation",
    description: "Create a new Evaluation for a Customer Profile.",
    method: "POST",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations",
    operationId: "CreateCustomerProfileEvaluation",
    inputSchema: z.object({ customerProfileSid, ...evaluationSchema.shape }).strict(),
    handler: (input: { customerProfileSid: string } & EvaluationInput, { client }) =>
      client.createCustomerProfileEvaluation(input.customerProfileSid, { PolicySid: input.policySid }),
  }),
  defineTool({
    name: "trusthub_FetchCustomerProfileEvaluation",
    description: "Fetch a specific Evaluation of a Customer Profile.",
    method: "GET",
    path: "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations/{Sid}",
    operationId: "FetchCustomerProfileEvaluation",
    inputSchema: z.object({ customerProfileSid, sid }).strict(),
    handler: (input: { customerProfileSid: string; sid: string }, { client }) =>
      client.fetchCustomerProfileEvaluation(input.customerProfileSid, input.sid),
  }),
  defineTool({
    name: "trusthub_DeleteCustomerProfile",
    description: "Delete a specific Customer Profile.",
    method: "DELETE",
    path: "/v1/CustomerProfiles/{Sid}",
    operationId: "DeleteCustomerProfile",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.deleteCustomerProfile(input.sid),
  }),
  defineTool({
    name: "trusthub_FetchCustomerProfile",
    description: "Fetch a specific Customer Profile instance.",
    method: "GET",
    path: "/v1/CustomerProfiles/{Sid}",
    operationId: "FetchCustomerProfile",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.fetchCustomerProfile(input.sid),
  }),
  defineTool({
    name: "trusthub_UpdateCustomerProfile",
    description: "Update a Customer Profile in an account.",
    method: "POST",
    path: "/v1/CustomerProfiles/{Sid}",
    operationId: "UpdateCustomerProfile",
    inputSchema: z.object({ sid, ...profileUpdateShape }).strict(),
    handler: (
      input: {
        sid: string;
        email?: string;
        friendlyName?: string;
        status?: "draft" | "pending-review" | "in-review" | "twilio-rejected" | "twilio-approved";
        statusCallback?: string;
      },
      { client }
    ) =>
      client.updateCustomerProfile(input.sid, {
        Email: input.email,
        FriendlyName: input.friendlyName,
        Status: input.status,
        StatusCallback: input.statusCallback,
      }),
  }),
  defineTool({
    name: "trusthub_ListEndUserType",
    description: "Retrieve a list of all End User Types.",
    method: "GET",
    path: "/v1/EndUserTypes",
    operationId: "ListEndUserType",
    inputSchema: z.object({ ...pageShape }).strict(),
    handler: (input: PageInput, { client }) => client.listEndUserType(pageOf(input)),
  }),
  defineTool({
    name: "trusthub_FetchEndUserType",
    description: "Fetch a specific End User Type instance.",
    method: "GET",
    path: "/v1/EndUserTypes/{Sid}",
    operationId: "FetchEndUserType",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.fetchEndUserType(input.sid),
  }),
  defineTool({
    name: "trusthub_ListEndUser",
    description: "Retrieve a list of all End Users for an account.",
    method: "GET",
    path: "/v1/EndUsers",
    operationId: "ListEndUser",
    inputSchema: z.object({ ...pageShape }).strict(),
    handler: (input: PageInput, { client }) => client.listEndUser(pageOf(input)),
  }),
  defineTool({
    name: "trusthub_CreateEndUser",
    description: "Create a new End User.",
    method: "POST",
    path: "/v1/EndUsers",
    operationId: "CreateEndUser",
    inputSchema: z
      .object({
        friendlyName: z.string().min(1).describe("The string that you assigned to describe the resource."),
        type: z.string().min(1).describe("The type of End User - can be 'individual' or 'business'."),
        attributes,
      })
      .strict(),
    handler: (input: { friendlyName: string; type: string; attributes?: JsonValue }, { client }) =>
      client.createEndUser({ FriendlyName: input.friendlyName, Type: input.type, Attributes: input.attributes }),
  }),
  defineTool({
    name: "trusthub_DeleteEndUser",
    description: "Delete a specific End User.",
    method: "DELETE",
    path: "/v1/EndUsers/{Sid}",
    operationId: "DeleteEndUser",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.deleteEndUser(input.sid),
  }),
  defineTool({
    name: "trusthub_FetchEndUser",
    description: "Fetch a specific End User instance.",
    method: "GET",
    path: "/v1/EndUsers/{Sid}",
    operationId: "FetchEndUser",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.fetchEndUser(input.sid),
  }),
  defineTool({
    name: "trusthub_UpdateEndUser",
    description: "Update an existing End User.",
    method: "POST",
    path: "/v1/EndUsers/{Sid}",
    operationId: "UpdateEndUser",
    inputSchema: z
      .object({
        sid,
        friendlyName: z.string().optional().describe("The string that you assigned to describe the resource."),
        attributes,
      })
      .strict(),
    handler: (input: { sid: string; friendlyName?: string; attributes?: JsonValue }, { client }) =>
      client.updateEndUser(input.sid, { FriendlyName: input.friendlyName, Attributes: input.attributes }),
  }),
  defineTool({
    name: "trusthub_ListPolicies",
    description: "Retrieve a list of all Policies.",
    method: "GET",
    path: "/v1/Policies",
    operationId: "ListPolicies",
    inputSchema: z.object({ ...pageShape }).strict(),
    handler: (input: PageInput, { client }) => client.listPolicies(pageOf(input)),
  }),
  defineTool({
    name: "trusthub_FetchPolicies",
    description: "Fetch a specific Policy instance.",
    method: "GET",
    path: "/v1/Policies/{Sid}",
    operationId: "FetchPolicies",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.fetchPolicies(input.sid),
  }),
  defineTool({
    name: "trusthub_ListSupportingDocumentType",
    description: "Retrieve a list of all Supporting Document Types.",
    method: "GET",
    path: "/v1/SupportingDocumentTypes",
    operationId: "ListSupportingDocumentType",
    inputSchema: z.object({ ...pageShape }).strict(),
    handler: (input: PageInput, { client }) => client.listSupportingDocumentType(pageOf(input)),
  }),
  defineTool({
    name: "trusthub_FetchSupportingDocumentType",
    description: "Fetch a specific Supporting Document Type instance.",
    method: "GET",
    path: "/v1/SupportingDocumentTypes/{Sid}",
    operationId: "FetchSupportingDocumentType",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.fetchSupportingDocumentType(input.sid),
  }),
  defineTool({
    name: "trusthub_ListSupportingDocument",
    description: "Retrieve a list of all Supporting Documents for an account.",
    method: "GET",
    path: "/v1/SupportingDocuments",
    operationId: "ListSupportingDocument",
    inputSchema: z.object({ ...pageShape }).strict(),
    handler: (input: PageInput, { client }) => client.listSupportingDocument(pageOf(input)),
  }),
  defineTool({
    name: "trusthub_CreateSupportingDocument",
    description: "Create a new Supporting Document.",
    method: "POST",
    path: "/v1/SupportingDocuments",
    operationId: "CreateSupportingDocument",
    inputSchema: z
      .object({
        friendlyName: z.string().min(1).describe("The string that you assigned to describe the resource."),
        type: z.string().min(1).describe("The type of the Supporting Document."),
        attributes,
      })
      .strict(),
    handler: (input: { friendlyName: string; type: string; attributes?: JsonValue }, { client }) =>
      client.createSupportingDocument({
        FriendlyName: input.friendlyName,
        Type: input.type,
        Attributes: input.attributes,
      }),
  }),
  defineTool({
    name: "trusthub_DeleteSupportingDocument",
    description: "Delete a specific Supporting Document.",
    method: "DELETE",
    path: "/v1/SupportingDocuments/{Sid}",
    operationId: "DeleteSupportingDocument",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.deleteSupportingDocument(input.sid),
  }),
  defineTool({
    name: "trusthub_FetchSupportingDocument",
    description: "Fetch a specific Supporting Document instance.",
    method: "GET",
    path: "/v1/SupportingDocuments/{Sid}",
    operationId: "FetchSupportingDocument",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.fetchSupportingDocument(input.sid),
  }),
  defineTool({
    name: "trusthub_UpdateSupportingDocument",
    description: "Update an existing Supporting Document.",
    method: "POST",
    path: "/v1/SupportingDocuments/{Sid}",
    operationId: "UpdateSupportingDocument",
    inputSchema: z
      .object({
        sid,
        friendlyName: z.string().optional().describe("The string that you assigned to describe the resource."),
        attributes,
      })
      .strict(),
    handler: (input: { sid: string; friendlyName?: string; attributes?: JsonValue }, { client }) =>
      client.updateSupportingDocument(input.sid, {
        FriendlyName: input.friendlyName,
        Attributes: input.attributes,
      }),
  }),
  defineTool({
    name: "trusthub_ListTrustProduct",
    description: "Retrieve a list of all Trust Products for an account.",
    method: "GET",
    path: "/v1/TrustProducts",
    operationId: "ListTrustProduct",
    inputSchema: z.object(profileListShape).strict(),
    handler: (
      input: {
        status?: "draft" | "pending-review" | "in-review" | "twilio-rejected" | "twilio-approved";
        friendlyName?: string;
        policySid?: string;
      } & PageInput,
      { client }
    ) =>
      client.listTrustProduct({
        status: input.status,
        friendlyName: input.friendlyName,
        policySid: input.policySid,
        ...pageOf(input),
      }),
  }),
  defineTool({
    name: "trusthub_CreateTrustProduct",
    description: "Create a new Trust Product.",
    method: "POST",
    path: "/v1/TrustProducts",
    operationId: "CreateTrustProduct",
    inputSchema: profileCreateSchema,
    handler: (input: ProfileBodyInput, { client }) =>
      client.createTrustProduct({
        FriendlyName: input.friendlyName,
        Email: input.email,
        PolicySid: input.policySid,
        StatusCallback: input.statusCallback,
      }),
  }),
  defineTool({
    name: "trusthub_DeleteTrustProduct",
    description: "Delete a specific Trust Product.",
    method: "DELETE",
    path: "/v1/TrustProducts/{Sid}",
    operationId: "DeleteTrustProduct",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.deleteTrustProduct(input.sid),
  }),
  defineTool({
    name: "trusthub_FetchTrustProduct",
    description: "Fetch a specific Trust Product instance.",
    method: "GET",
    path: "/v1/TrustProducts/{Sid}",
    operationId: "FetchTrustProduct",
    inputSchema: z.object({ sid }).strict(),
    handler: (input: { sid: string }, { client }) => client.fetchTrustProduct(input.sid),
  }),
  defineTool({
    name: "trusthub_UpdateTrustProduct",
    description: "Update a Trust Product in an account.",
    method: "POST",
    path: "/v1/TrustProducts/{Sid}",
    operationId: "UpdateTrustProduct",
    inputSchema: z.object({ sid, ...profileUpdateShape }).strict(),
    handler: (
      input: {
        sid: string;
        email?: string;
        friendlyName?: string;
        status?: "draft" | "pending-review" | "in-review" | "twilio-rejected" | "twilio-approved";
        statusCallback?: string;
      },
      { client }
    ) =>
      client.updateTrustProduct(input.sid, {
        Email: input.email,
        FriendlyName: input.friendlyName,
        Status: input.status,
        StatusCallback: input.statusCallback,
      }),
  }),
  defineTool({
    name: "trusthub_ListTrustProductChannelEndpointAssignment",
    description: "Retrieve a list of all channel endpoint assignments for a Trust Product.",
    method: "GET",
    path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments",
    operationId: "ListTrustProductChannelEndpointAssignment",
    inputSchema: z.object({ trustProductSid, ...assignmentPageSchema.shape }).strict(),
    handler: (input: { trustProductSid: string } & AssignmentPageInput, { client }) =>
      client.listTrustProductChannelEndpointAssignment(input.trustProductSid, {
        channelEndpointSid: input.channelEndpointSid,
        channelEndpointSids: input.channelEndpointSids,
        ...pageOf(input),
      }),
  }),
  defineTool({
    name: "trusthub_CreateTrustProductChannelEndpointAssignment",
    description: "Create a new channel endpoint assignment for a Trust Product.",
    method: "POST",
    path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments",
    operationId: "CreateTrustProductChannelEndpointAssignment",
    inputSchema: z.object({ trustProductSid, ...channelEndpointAssignmentSchema.shape }).strict(),
    handler: (input: { trustProductSid: string } & ChannelEndpointAssignmentInput, { client }) =>
      client.createTrustProductChannelEndpointAssignment(input.trustProductSid, {
        ChannelEndpointType: input.channelEndpointType,
        ChannelEndpointSid: input.channelEndpointSid,
      }),
  }),
  defineTool({
    name: "trusthub_DeleteTrustProductChannelEndpointAssignment",
    description: "Remove a channel endpoint assignment from a Trust Product.",
    method: "DELETE",
    path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}",
    operationId: "DeleteTrustProductChannelEndpointAssignment",
    inputSchema: z.object({ trustProductSid, sid }).strict(),
    handler: (input: { trustProductSid: string; sid: string }, { client }) =>
      client.deleteTrustProductChannelEndpointAssignment(input.trustProductSid, input.sid),
  }),
  defineTool({
    name: "trusthub_FetchTrustProductChannelEndpointAssignment",
    description: "Fetch a specific channel endpoint assignment of a Trust Product.",
    method: "GET",
    path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}",
    operationId: "FetchTrustProductChannelEndpointAssignment",
    inputSchema: z.object({ trustProductSid, sid }).strict(),
    handler: (input: { trustProductSid: string; sid: string }, { client }) =>
      client.fetchTrustProductChannelEndpointAssignment(input.trustProductSid, input.sid),
  }),
  defineTool({
    name: "trusthub_ListTrustProductEntityAssignment",
    description: "Retrieve a list of all entity assignments for a Trust Product.",
    method: "GET",
    path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments",
    operationId: "ListTrustProductEntityAssignment",
    inputSchema: z.object({ trustProductSid, ...pageShape }).strict(),
    handler: (input: { trustProductSid: string } & PageInput, { client }) =>
      client.listTrustProductEntityAssignment(input.trustProductSid, pageOf(input)),
  }),
  defineTool({
    name: "trusthub_CreateTrustProductEntityAssignment",
    description: "Create a new entity assignment for a Trust Product.",
    method: "POST",
    path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments",
    operationId: "CreateTrustProductEntityAssignment",
    inputSchema: z.object({ trustProductSid, ...entityAssignmentSchema.shape }).strict(),
    handler: (input: { trustProductSid: string } & EntityAssignmentInput, { client }) =>
      client.createTrustProductEntityAssignment(input.trustProductSid, { ObjectSid: input.objectSid }),
  }),
  defineTool({
    name: "trusthub_DeleteTrustProductEntityAssignment",
    description: "Remove an entity assignment from a Trust Product.",
    method: "DELETE",
    path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}",
    operationId: "DeleteTrustProductEntityAssignment",
    inputSchema: z.object({ trustProductSid, sid }).strict(),
    handler: (input: { trustProductSid: string; sid: string }, { client }) =>
      client.deleteTrustProductEntityAssignment(input.trustProductSid, input.sid),
  }),
  defineTool({
    name: "trusthub_FetchTrustProductEntityAssignment",
    description: "Fetch a specific entity assignment of a Trust Product.",
    method: "GET",
    path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}",
    operationId: "FetchTrustProductEntityAssignment",
    inputSchema: z.object({ trustProductSid, sid }).strict(),
    handler: (input: { trustProductSid: string; sid: string }, { client }) =>
      client.fetchTrustProductEntityAssignment(input.trustProductSid, input.sid),
  }),
  defineTool({
    name: "trusthub_ListTrustProductEvaluation",
    description: "Retrieve a list of Evaluations associated with a Trust Product.",
    method: "GET",
    path: "/v1/TrustProducts/{TrustProductSid}/Evaluations",
    operationId: "ListTrustProductEvaluation",
    inputSchema: z.object({ trustProductSid, ...pageShape }).strict(),
    handler: (input: { trustProductSid: string } & PageInput, { client }) =>
      client.listTrustProductEvaluation(input.trustProductSid, pageOf(input)),
  }),
  defineTool({
    name: "trusthub_CreateTrustProductEvaluation",
    description: "Create a new Evaluation for a Trust Product.",
    method: "POST",
    path: "/v1/TrustProducts/{TrustProductSid}/Evaluations",
    operationId: "CreateTrustProductEvaluation",
    inputSchema: z.object({ trustProductSid, ...evaluationSchema.shape }).strict(),
    handler: (input: { trustProductSid: string } & EvaluationInput, { client }) =>
      client.createTrustProductEvaluation(input.trustProductSid, { PolicySid: input.policySid }),
  }),
  defineTool({
    name: "trusthub_FetchTrustProductEvaluation",
    description: "Fetch a specific Evaluation of a Trust Product.",
    method: "GET",
    path: "/v1/TrustProducts/{TrustProductSid}/Evaluations/{Sid}",
    operationId: "FetchTrustProductEvaluation",
    inputSchema: z.object({ trustProductSid, sid }).strict(),
    handler: (input: { trustProductSid: string; sid: string }, { client }) =>
      client.fetchTrustProductEvaluation(input.trustProductSid, input.sid),
  }),
];

/** Create a tool context backed by a fresh {@link TrusthubClient}. */
export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TrusthubClient(config) };
}

/** Invoke a registered MCP tool by name. */
export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

/** List the registered tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
