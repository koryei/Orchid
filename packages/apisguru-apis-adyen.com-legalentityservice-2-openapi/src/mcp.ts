/**
 * Semantic MCP server for the Adyen Legal Entity Management API (v2).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  LegalEntityClient,
  LegalEntityError,
  type AcceptTermsOfServiceRequest,
  type BusinessLineInfo,
  type BusinessLineInfoUpdate,
  type Document,
  type GeneratePciDescriptionRequest,
  type GetTermsOfServiceDocumentRequest,
  type LegalEntityInfo,
  type LegalEntityInfoRequiredType,
  type OnboardingLinkInfo,
  type PciSigningRequest,
  type SDKConfig,
  type TransferInstrumentInfo,
} from "./client";
import { redactSecrets, scanPayload } from "./security";

const idSchema = z.string().min(1).describe("Unique identifier of the resource.");

const addressSchema = z
  .object({
    city: z.string().optional(),
    country: z.string().min(2).max(2).describe("Two-letter ISO 3166-1 alpha-2 country code."),
    postalCode: z.string().optional(),
    stateOrProvince: z.string().optional(),
    street: z.string().optional(),
    street2: z.string().optional(),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string().min(1),
    infix: z.string().optional(),
    lastName: z.string().min(1),
  })
  .strict();

const phoneSchema = z
  .object({
    number: z.string().min(1),
    type: z.string().optional(),
  })
  .strict();

const webDataSchema = z
  .object({ webAddress: z.string().optional(), webAddressId: z.string().optional() })
  .strict();

const taxInformationSchema = z
  .object({
    country: z.string().length(2).optional(),
    number: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const individualSchema = z
  .object({
    birthData: z.object({ dateOfBirth: z.string().optional() }).strict().optional(),
    email: z.string().optional(),
    identificationData: z
      .object({
        cardNumber: z.string().optional(),
        expiryDate: z.string().optional(),
        issuerCountry: z.string().optional(),
        issuerState: z.string().optional(),
        nationalIdExempt: z.boolean().optional(),
        number: z.string().optional(),
        type: z.literal("nationalIdNumber"),
      })
      .strict()
      .optional(),
    name: nameSchema,
    nationality: z.string().optional(),
    phone: phoneSchema.optional(),
    residentialAddress: addressSchema,
    taxInformation: z.array(taxInformationSchema).optional(),
    webData: webDataSchema.optional(),
  })
  .strict();

const organizationSchema = z
  .object({
    dateOfIncorporation: z.string().optional(),
    description: z.string().optional(),
    doingBusinessAs: z.string().optional(),
    email: z.string().optional(),
    legalName: z.string().min(1),
    phone: phoneSchema.optional(),
    principalPlaceOfBusiness: addressSchema.optional(),
    registeredAddress: addressSchema,
    registrationNumber: z.string().optional(),
    stockData: z
      .object({
        marketIdentifier: z.string().optional(),
        stockNumber: z.string().optional(),
        tickerSymbol: z.string().optional(),
      })
      .strict()
      .optional(),
    taxInformation: z.array(taxInformationSchema).optional(),
    taxReportingClassification: z
      .object({
        businessType: z
          .enum([
            "other",
            "listedPublicCompany",
            "subsidiaryOfListedPublicCompany",
            "governmentalOrganization",
            "internationalOrganization",
            "financialInstitution",
          ])
          .optional(),
        financialInstitutionNumber: z.string().optional(),
        mainSourceOfIncome: z
          .enum(["businessOperation", "realEstateSales", "investmentInterestOrRoyalty", "propertyRental", "other"])
          .optional(),
        type: z
          .enum(["nonFinancialNonReportable", "financialNonReportable", "nonFinancialActive", "nonFinancialPassive"])
          .optional(),
      })
      .strict()
      .optional(),
    type: z
      .enum([
        "associationIncorporated",
        "governmentalOrganization",
        "listedPublicCompany",
        "nonProfit",
        "partnershipIncorporated",
        "privateCompany",
      ])
      .optional(),
    vatAbsenceReason: z.enum(["industryExemption", "belowTaxThreshold"]).optional(),
    vatNumber: z.string().optional(),
    webData: webDataSchema.optional(),
  })
  .strict();

const trustLikeShape = {
  countryOfGoverningLaw: z.string().length(2),
  dateOfIncorporation: z.string().optional(),
  doingBusinessAs: z.string().optional(),
  name: z.string().min(1),
  principalPlaceOfBusiness: addressSchema.optional(),
  registeredAddress: addressSchema,
  registrationNumber: z.string().optional(),
  taxInformation: z.array(taxInformationSchema).optional(),
  vatAbsenceReason: z.enum(["industryExemption", "belowTaxThreshold"]).optional(),
  vatNumber: z.string().optional(),
};

const soleProprietorshipSchema = z.object(trustLikeShape).strict();

const trustSchema = z
  .object({
    ...trustLikeShape,
    type: z.enum([
      "cashManagementTrust",
      "corporateUnitTrust",
      "deceasedEstate",
      "discretionaryInvestmentTrust",
      "discretionaryServicesManagementTrust",
      "discretionaryTradingTrust",
      "firstHomeSaverAccountsTrust",
      "fixedTrust",
      "fixedUnitTrust",
      "hybridTrust",
      "listedPublicUnitTrust",
      "otherTrust",
      "pooledSuperannuationTrust",
      "publicTradingTrust",
      "unlistedPublicUnitTrust",
    ]),
    undefinedBeneficiaryInfo: z
      .array(z.object({ description: z.string().optional(), reference: z.string().optional() }).strict())
      .optional(),
  })
  .strict();

const unincorporatedPartnershipSchema = z
  .object({ ...trustLikeShape, type: z.string().min(1) })
  .strict();

const entityAssociationSchema = z
  .object({
    associatorId: z.string().optional(),
    entityType: z.string().optional(),
    jobTitle: z.string().optional(),
    legalEntityId: idSchema,
    name: z.string().optional(),
    settlorExemptionReason: z.array(z.string()).optional(),
    type: z.enum([
      "definedBeneficiary",
      "director",
      "pciSignatory",
      "protector",
      "secondaryTrustee",
      "settlor",
      "signatory",
      "soleProprietorship",
      "trust",
      "uboThroughControl",
      "uboThroughOwnership",
      "ultimateParentCompany",
      "undefinedBeneficiary",
    ]),
  })
  .strict();

const amountSchema = z
  .object({ currency: z.string().optional(), value: z.number().int().optional() })
  .strict();

const capabilitySettingsSchema = z
  .object({
    amountPerIndustry: z.record(amountSchema).optional(),
    authorizedCardUsers: z.boolean().optional(),
    fundingSource: z.array(z.enum(["credit", "debit", "prepaid"])).optional(),
    interval: z.enum(["daily", "monthly", "weekly"]).optional(),
    maxAmount: amountSchema.optional(),
  })
  .strict();

const verificationErrorSchema: z.ZodType<unknown> = z.lazy(() =>
  z
    .object({
      capabilities: z.array(z.string()).optional(),
      code: z.string().optional(),
      message: z.string().optional(),
      remediatingActions: z
        .array(z.object({ code: z.string().optional(), message: z.string().optional() }).strict())
        .optional(),
      subErrors: z.array(verificationErrorSchema).optional(),
      type: z.enum(["dataMissing", "dataReview", "invalidInput", "pendingStatus", "rejected"]).optional(),
    })
    .strict()
);

const legalEntityCapabilitySchema = z
  .object({
    allowed: z.boolean().optional(),
    allowedLevel: z.enum(["high", "low", "medium", "notApplicable"]).optional(),
    allowedSettings: capabilitySettingsSchema.optional(),
    problems: z
      .array(
        z
          .object({
            entity: z
              .object({
                documents: z.array(z.string()).optional(),
                id: z.string().optional(),
                owner: z
                  .object({
                    documents: z.array(z.string()).optional(),
                    id: z.string().optional(),
                    type: z.enum(["BankAccount", "Document", "LegalEntity", "product"]).optional(),
                  })
                  .strict()
                  .optional(),
                type: z.enum(["BankAccount", "Document", "LegalEntity", "product"]).optional(),
              })
              .strict()
              .optional(),
            verificationErrors: z.array(verificationErrorSchema).optional(),
          })
          .strict()
      )
      .optional(),
    requested: z.boolean().optional(),
    requestedLevel: z.enum(["high", "low", "medium", "notApplicable"]).optional(),
    requestedSettings: capabilitySettingsSchema.optional(),
    transferInstruments: z
      .array(
        z
          .object({
            allowed: z.boolean().optional(),
            id: z.string().optional(),
            requested: z.boolean().optional(),
            verificationStatus: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    verificationStatus: z.string().optional(),
  })
  .strict();

const capabilitiesSchema = z.record(legalEntityCapabilitySchema);

const legalEntityTypeSchema = z.enum([
  "individual",
  "organization",
  "soleProprietorship",
  "trust",
  "unincorporatedPartnership",
]);

const legalEntityInfoShape = {
  capabilities: capabilitiesSchema.optional(),
  entityAssociations: z.array(entityAssociationSchema).optional(),
  individual: individualSchema.optional(),
  organization: organizationSchema.optional(),
  reference: z.string().max(150).optional(),
  soleProprietorship: soleProprietorshipSchema.optional(),
  trust: trustSchema.optional(),
  type: legalEntityTypeSchema.optional(),
  unincorporatedPartnership: unincorporatedPartnershipSchema.optional(),
  verificationPlan: z.string().optional(),
};

const legalEntityInfoSchema = z.object(legalEntityInfoShape).strict();

const legalEntityInfoRequiredTypeSchema = z.object({ ...legalEntityInfoShape, type: legalEntityTypeSchema }).strict();

const sourceOfFundsSchema = z
  .object({
    acquiringBusinessLineId: z.string().optional(),
    adyenProcessedFunds: z.boolean().optional(),
    description: z.string().optional(),
    type: z.literal("business").optional(),
  })
  .strict();

const webDataExemptionSchema = z
  .object({ reason: z.enum(["noOnlinePresence", "notCollectedDuringOnboarding"]).optional() })
  .strict();

const businessLineInfoSchema = z
  .object({
    capability: z.enum(["receivePayments", "receiveFromPlatformPayments", "issueBankAccount"]),
    industryCode: z.string().min(1),
    legalEntityId: idSchema,
    salesChannels: z.array(z.string()).optional(),
    sourceOfFunds: sourceOfFundsSchema.optional(),
    webData: z.array(webDataSchema).optional(),
    webDataExemption: webDataExemptionSchema.optional(),
  })
  .strict();

const businessLineInfoUpdateSchema = z
  .object({
    capability: z.enum(["receivePayments", "receiveFromPlatformPayments", "issueBankAccount"]).optional(),
    industryCode: z.string().min(1).optional(),
    legalEntityId: idSchema.optional(),
    salesChannels: z.array(z.string()).optional(),
    sourceOfFunds: sourceOfFundsSchema.optional(),
    webData: z.array(webDataSchema).optional(),
    webDataExemption: webDataExemptionSchema.optional(),
  })
  .strict();

const attachmentSchema = z
  .object({
    content: z.string().min(1).describe("Document content as a Base64-encoded string."),
    contentType: z.string().optional(),
    filename: z.string().optional(),
    pageName: z.string().optional(),
    pageType: z.string().optional(),
  })
  .strict();

const documentTypeSchema = z.enum([
  "bankStatement",
  "driversLicense",
  "identityCard",
  "nationalIdNumber",
  "passport",
  "proofOfAddress",
  "proofOfNationalIdNumber",
  "proofOfResidency",
  "registrationDocument",
  "vatDocument",
  "proofOfOrganizationTaxInfo",
  "proofOfIndividualTaxId",
  "proofOfOwnership",
  "proofOfSignatory",
  "liveSelfie",
  "proofOfIndustry",
  "constitutionalDocument",
  "proofOfFundingOrWealthSource",
]);

const documentSchema = z
  .object({
    attachment: attachmentSchema.optional(),
    attachments: z.array(attachmentSchema).optional(),
    creationDate: z.string().optional(),
    description: z.string().min(1),
    expiryDate: z.string().optional(),
    fileName: z.string().optional(),
    id: z.string().optional(),
    issuerCountry: z.string().optional(),
    issuerState: z.string().optional(),
    modificationDate: z.string().optional(),
    number: z.string().optional(),
    owner: z.object({ id: idSchema, type: z.string().min(1) }).strict().optional(),
    type: documentTypeSchema,
  })
  .strict();

const bankAccountInfoSchema = z
  .object({
    accountNumber: z.string().optional(),
    accountType: z.string().optional(),
    bankBicSwift: z.string().optional(),
    bankCity: z.string().optional(),
    bankCode: z.string().optional(),
    bankName: z.string().optional(),
    branchCode: z.string().optional(),
    checkCode: z.string().optional(),
    countryCode: z.string().optional(),
    currencyCode: z.string().min(3).describe("Three-character ISO currency code, for example EUR."),
    iban: z.string().optional(),
    trustedSource: z.boolean().optional(),
  })
  .strict();

const transferInstrumentInfoSchema = z
  .object({
    bankAccount: bankAccountInfoSchema,
    legalEntityId: idSchema,
    type: z.enum(["bankAccount", "recurringDetail"]),
  })
  .strict();

const onboardingLinkInfoSchema = z
  .object({
    locale: z.string().optional(),
    redirectUrl: z.string().optional(),
    settings: z.record(z.boolean()).optional(),
    themeId: z.string().optional(),
  })
  .strict();

const generatePciRequestSchema = z
  .object({
    additionalSalesChannels: z.array(z.enum(["eCommerce", "ecomMoto", "pos", "posMoto"])).optional(),
    language: z.string().optional(),
  })
  .strict();

const pciSigningRequestSchema = z
  .object({
    pciTemplateReferences: z.array(z.string().min(1)).min(1),
    signedBy: idSchema,
  })
  .strict();

const termsOfServiceTypeSchema = z.enum([
  "adyenAccount",
  "adyenCapital",
  "adyenCard",
  "adyenForPlatformsAdvanced",
  "adyenForPlatformsManage",
  "adyenFranchisee",
  "adyenIssuing",
  "adyenPccr",
]);

const getTermsOfServiceDocumentRequestSchema = z
  .object({ language: z.string().min(2), type: termsOfServiceTypeSchema })
  .strict();

const acceptTermsOfServiceRequestSchema = z.object({ acceptedBy: idSchema, ipAddress: z.string().optional() }).strict();

const verificationCodeSchema = z
  .string()
  .optional()
  .describe("Suberror code used as the requested verification code (test environment only).");

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

/**
 * Wraps a tool schema so hostile input is rejected before the recursive Zod
 * schemas run: prototype-pollution keys, oversized payloads and deep nesting.
 */
function hardenSchema(inner: z.ZodType<unknown>): z.ZodType<unknown> {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      for (const issue of scanPayload(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
      }
    })
    .pipe(inner);
}

/** Wraps a handler so failures never echo credentials back to the caller. */
function hardenHandler(run: (input: unknown) => Promise<unknown>): (input: unknown) => Promise<unknown> {
  return async (input: unknown): Promise<unknown> => {
    try {
      return await run(input);
    } catch (error) {
      const raw = error instanceof Error ? error.message : "Request failed";
      const message = redactSecrets(raw);
      if (error instanceof LegalEntityError) {
        throw new LegalEntityError(message, error.status, error.body);
      }
      throw new Error(message);
    }
  };
}

function hardenTool(tool: MCPTool): MCPTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    inputSchema: hardenSchema(tool.inputSchema),
    handler: hardenHandler(tool.handler),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new LegalEntityClient(config);
  const tools: MCPTool[] = [
    {
      name: "createBusinessLine",
      description: "Creates a business line describing a legal entity's industry and source of funds.",
      method: "POST",
      path: "/businessLines",
      inputSchema: businessLineInfoSchema,
      handler: async (input: unknown): Promise<unknown> =>
        client.createBusinessLine(businessLineInfoSchema.parse(input) as BusinessLineInfo),
    },
    {
      name: "deleteBusinessLine",
      description: "Deletes a business line by its unique identifier.",
      method: "DELETE",
      path: "/businessLines/{id}",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.deleteBusinessLine(parsed.id);
      },
    },
    {
      name: "getBusinessLine",
      description: "Returns the details of a single business line.",
      method: "GET",
      path: "/businessLines/{id}",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getBusinessLine(parsed.id);
      },
    },
    {
      name: "updateBusinessLine",
      description: "Updates the industry code, capability or web data of a business line.",
      method: "PATCH",
      path: "/businessLines/{id}",
      inputSchema: z.object({ id: idSchema, body: businessLineInfoUpdateSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema, body: businessLineInfoUpdateSchema }).strict().parse(input);
        return client.updateBusinessLine(parsed.id, parsed.body as BusinessLineInfoUpdate);
      },
    },
    {
      name: "uploadDocumentForVerificationChecks",
      description: "Uploads a document used by Adyen for verification checks on a legal entity.",
      method: "POST",
      path: "/documents",
      inputSchema: z.object({ body: documentSchema, requestedVerificationCode: verificationCodeSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({ body: documentSchema, requestedVerificationCode: verificationCodeSchema })
          .strict()
          .parse(input);
        return client.uploadDocumentForVerificationChecks(parsed.body as Document, parsed.requestedVerificationCode);
      },
    },
    {
      name: "deleteDocument",
      description: "Deletes a document by its unique identifier.",
      method: "DELETE",
      path: "/documents/{id}",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.deleteDocument(parsed.id);
      },
    },
    {
      name: "getDocument",
      description: "Returns a document, optionally without its content.",
      method: "GET",
      path: "/documents/{id}",
      inputSchema: z.object({ id: idSchema, skipContent: z.boolean().optional() }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema, skipContent: z.boolean().optional() }).strict().parse(input);
        return client.getDocument(parsed.id, parsed.skipContent);
      },
    },
    {
      name: "updateDocument",
      description: "Updates an existing document.",
      method: "PATCH",
      path: "/documents/{id}",
      inputSchema: z
        .object({ id: idSchema, body: documentSchema, requestedVerificationCode: verificationCodeSchema })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({ id: idSchema, body: documentSchema, requestedVerificationCode: verificationCodeSchema })
          .strict()
          .parse(input);
        return client.updateDocument(parsed.id, parsed.body as Document, parsed.requestedVerificationCode);
      },
    },
    {
      name: "createLegalEntity",
      description: "Creates a legal entity that will be onboarded in your platform.",
      method: "POST",
      path: "/legalEntities",
      inputSchema: z
        .object({ body: legalEntityInfoRequiredTypeSchema, requestedVerificationCode: verificationCodeSchema })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({ body: legalEntityInfoRequiredTypeSchema, requestedVerificationCode: verificationCodeSchema })
          .strict()
          .parse(input);
        return client.createLegalEntity(parsed.body as LegalEntityInfoRequiredType, parsed.requestedVerificationCode);
      },
    },
    {
      name: "getLegalEntity",
      description: "Returns a legal entity by its unique identifier.",
      method: "GET",
      path: "/legalEntities/{id}",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getLegalEntity(parsed.id);
      },
    },
    {
      name: "updateLegalEntity",
      description: "Updates a legal entity, including associations and capabilities.",
      method: "PATCH",
      path: "/legalEntities/{id}",
      inputSchema: z
        .object({ id: idSchema, body: legalEntityInfoSchema, requestedVerificationCode: verificationCodeSchema })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({ id: idSchema, body: legalEntityInfoSchema, requestedVerificationCode: verificationCodeSchema })
          .strict()
          .parse(input);
        return client.updateLegalEntity(parsed.id, parsed.body as LegalEntityInfo, parsed.requestedVerificationCode);
      },
    },
    {
      name: "getAllBusinessLinesUnderLegalEntity",
      description: "Returns the business lines owned by a legal entity.",
      method: "GET",
      path: "/legalEntities/{id}/businessLines",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getAllBusinessLinesUnderLegalEntity(parsed.id);
      },
    },
    {
      name: "getLinkToAdyenhostedOnboardingPage",
      description: "Creates a link to an Adyen-hosted onboarding page for a legal entity.",
      method: "POST",
      path: "/legalEntities/{id}/onboardingLinks",
      inputSchema: z.object({ id: idSchema, body: onboardingLinkInfoSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema, body: onboardingLinkInfoSchema }).strict().parse(input);
        return client.getLinkToAdyenhostedOnboardingPage(parsed.id, parsed.body as OnboardingLinkInfo);
      },
    },
    {
      name: "getPciQuestionnaireDetails",
      description: "Returns the signed PCI questionnaires of a legal entity.",
      method: "GET",
      path: "/legalEntities/{id}/pciQuestionnaires",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getPciQuestionnaireDetails(parsed.id);
      },
    },
    {
      name: "generatePciQuestionnaire",
      description: "Generates the PCI questionnaires required for a legal entity's sales channels.",
      method: "POST",
      path: "/legalEntities/{id}/pciQuestionnaires/generatePciTemplates",
      inputSchema: z.object({ id: idSchema, body: generatePciRequestSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema, body: generatePciRequestSchema }).strict().parse(input);
        return client.generatePciQuestionnaire(parsed.id, parsed.body as GeneratePciDescriptionRequest);
      },
    },
    {
      name: "signPciQuestionnaire",
      description: "Signs the generated PCI questionnaires for a legal entity.",
      method: "POST",
      path: "/legalEntities/{id}/pciQuestionnaires/signPciTemplates",
      inputSchema: z.object({ id: idSchema, body: pciSigningRequestSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema, body: pciSigningRequestSchema }).strict().parse(input);
        return client.signPciQuestionnaire(parsed.id, parsed.body as PciSigningRequest);
      },
    },
    {
      name: "getPciQuestionnaire",
      description: "Returns a single signed PCI questionnaire.",
      method: "GET",
      path: "/legalEntities/{id}/pciQuestionnaires/{pciid}",
      inputSchema: z.object({ id: idSchema, pciid: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema, pciid: idSchema }).strict().parse(input);
        return client.getPciQuestionnaire(parsed.id, parsed.pciid);
      },
    },
    {
      name: "getTermsOfServiceDocument",
      description: "Returns the Terms of Service document for a legal entity.",
      method: "POST",
      path: "/legalEntities/{id}/termsOfService",
      inputSchema: z.object({ id: idSchema, body: getTermsOfServiceDocumentRequestSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({ id: idSchema, body: getTermsOfServiceDocumentRequestSchema })
          .strict()
          .parse(input);
        return client.getTermsOfServiceDocument(parsed.id, parsed.body as GetTermsOfServiceDocumentRequest);
      },
    },
    {
      name: "acceptTermsOfService",
      description: "Accepts a Terms of Service document on behalf of a legal entity.",
      method: "PATCH",
      path: "/legalEntities/{id}/termsOfService/{termsofservicedocumentid}",
      inputSchema: z
        .object({ id: idSchema, termsofservicedocumentid: idSchema, body: acceptTermsOfServiceRequestSchema })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({ id: idSchema, termsofservicedocumentid: idSchema, body: acceptTermsOfServiceRequestSchema })
          .strict()
          .parse(input);
        return client.acceptTermsOfService(
          parsed.id,
          parsed.termsofservicedocumentid,
          parsed.body as AcceptTermsOfServiceRequest
        );
      },
    },
    {
      name: "getTermsOfServiceInformationForLegalEntity",
      description: "Returns Terms of Service acceptance information for a legal entity.",
      method: "GET",
      path: "/legalEntities/{id}/termsOfServiceAcceptanceInfos",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getTermsOfServiceInformationForLegalEntity(parsed.id);
      },
    },
    {
      name: "getTermsOfServiceStatus",
      description: "Returns the Terms of Service types that a legal entity still needs to accept.",
      method: "GET",
      path: "/legalEntities/{id}/termsOfServiceStatus",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getTermsOfServiceStatus(parsed.id);
      },
    },
    {
      name: "listHostedOnboardingPageThemes",
      description: "Returns the list of hosted onboarding page themes.",
      method: "GET",
      path: "/themes",
      inputSchema: z.object({}).strict(),
      handler: async (): Promise<unknown> => client.listHostedOnboardingPageThemes(),
    },
    {
      name: "getOnboardingLinkTheme",
      description: "Returns the details of a hosted onboarding page theme.",
      method: "GET",
      path: "/themes/{id}",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getOnboardingLinkTheme(parsed.id);
      },
    },
    {
      name: "createTransferInstrument",
      description: "Creates a transfer instrument, such as a bank account, owned by a legal entity.",
      method: "POST",
      path: "/transferInstruments",
      inputSchema: z
        .object({ body: transferInstrumentInfoSchema, requestedVerificationCode: verificationCodeSchema })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({ body: transferInstrumentInfoSchema, requestedVerificationCode: verificationCodeSchema })
          .strict()
          .parse(input);
        return client.createTransferInstrument(parsed.body as TransferInstrumentInfo, parsed.requestedVerificationCode);
      },
    },
    {
      name: "deleteTransferInstrument",
      description: "Deletes a transfer instrument by its unique identifier.",
      method: "DELETE",
      path: "/transferInstruments/{id}",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.deleteTransferInstrument(parsed.id);
      },
    },
    {
      name: "getTransferInstrument",
      description: "Returns the details of a transfer instrument.",
      method: "GET",
      path: "/transferInstruments/{id}",
      inputSchema: z.object({ id: idSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ id: idSchema }).strict().parse(input);
        return client.getTransferInstrument(parsed.id);
      },
    },
    {
      name: "updateTransferInstrument",
      description: "Updates a transfer instrument.",
      method: "PATCH",
      path: "/transferInstruments/{id}",
      inputSchema: z
        .object({
          id: idSchema,
          body: transferInstrumentInfoSchema,
          requestedVerificationCode: verificationCodeSchema,
        })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z
          .object({
            id: idSchema,
            body: transferInstrumentInfoSchema,
            requestedVerificationCode: verificationCodeSchema,
          })
          .strict()
          .parse(input);
        return client.updateTransferInstrument(
          parsed.id,
          parsed.body as TransferInstrumentInfo,
          parsed.requestedVerificationCode
        );
      },
    },
  ];
  return tools;
}

/** Hardened MCP tool set: safe schemas and secret-redacting handlers. */
export const MCP_TOOLS: readonly MCPTool[] = createMcpTools().map(hardenTool);

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Builds a hardened MCP tool set for a specific SDK configuration. */
export function createHardenedMcpTools(config: SDKConfig = {}): MCPTool[] {
  return createMcpTools(config).map(hardenTool);
}
