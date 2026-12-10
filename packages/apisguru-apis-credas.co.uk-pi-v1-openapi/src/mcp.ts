import { z } from "zod";
import {
  CredasClient,
  type AddDataCheckRequest,
  type AddDataCheckResponse,
  type AddIdDocumentImageRequest,
  type AddIdDocumentImageResponse,
  type AddImageRequest,
  type AddInstantRegistrationRequest,
  type AddInstantRegistrationResponse,
  type AddRegistrationRequest,
  type AddRegistrationResponse,
  type BankAccountVerificationRequest,
  type BankAccountVerificationResponse,
  type CheckSubmittedIdDocumentsResponse,
  type ClientOptions,
  type CompanyDetail,
  type GetReportViewByReferenceIdRequest,
  type GetReportViewByRegistrationIdRequest,
  type GetReportViewResponse,
  type GetWebVerificationsByReferenceIdRequest,
  type GetWebVerificationsByRegistrationIdRequest,
  type GetWebVerificationsResponse,
  type IdDocumentImageResponse,
  type ImageUrlResponse,
  type LivenessImageResponse,
  type OverrideCheckStatusRequest,
  type PagedRegistrationSummary,
  type PdfSectionsQuery,
  type PropertyRegisterCheckRequest,
  type PropertyRegisterCheckResponse,
  type RegistrationSearchQuery,
  type RegistrationSettings,
  type RegistrationSummary,
  type RegType,
  type StatusCheck,
  type StatusCheckRequest,
  type SupportedIdDocument,
  type UpdateContactDetailsRequest,
  type UpdateRegistrationStatusRequest,
} from "./client.js";

const AddressInput = z
  .object({
    addressLine1: z.string().describe("First line of the address."),
    addressLine2: z.string().optional().describe("Second line of the address."),
    addressLine3: z.string().optional().describe("Third line of the address."),
    city: z.string().describe("Town or city."),
    country: z.string().describe("Country name."),
    county: z.string().optional().describe("County or region."),
    postcode: z.string().describe("Postal code."),
  })
  .strict();

const PersonInput = z
  .object({
    forename: z.string().describe("Given name of the person."),
    middleName: z.string().optional().describe("Middle name of the person."),
    surname: z.string().describe("Family name of the person."),
    dateOfBirth: z.string().optional().describe("Date of birth as an ISO-8601 date-time string."),
  })
  .strict();

const KeyValueItemInput = z
  .object({
    key: z.string().optional().describe("Parameter key."),
    value: z.string().optional().describe("Parameter value."),
  })
  .strict();

const ReturnUrlsInput = z
  .object({
    returnUrl: z.string().optional().describe("URL the web journey returns to after completion."),
  })
  .strict();

const RegistrationSettingsInput = z
  .object({
    capturePersonalDetails: z.boolean().optional().describe("Capture personal details on the journey."),
    nameMatchRoutine: z.number().int().optional().describe("Fuzzy = 1, Strict = 2."),
    requiredChecks: z.array(z.number().int()).optional().describe("Check identifiers that must be performed."),
    skipEmailStep: z.boolean().optional().describe("Skip the email step of the journey."),
  })
  .strict();

const RegistrationIdInput = z
  .object({
    id: z.string().uuid().describe("Unique identifier of the registration."),
  })
  .strict();

const RegistrationBodyIdInput = z
  .object({
    registrationId: z.string().uuid().describe("Unique identifier of the registration."),
  })
  .strict();

const ImageInput = z
  .object({
    registrationId: z.string().uuid().describe("Unique identifier of the registration."),
    imageData: z.string().describe("Base64 encoded JPEG image."),
  })
  .strict();

export const VerifyBankAccountInput = z
  .object({
    accountDetails: z
      .object({
        sortcode: z.string().describe("Sort code of the bank account."),
        accountNumber: z.string().describe("Account number of the bank account."),
      })
      .strict()
      .describe("Bank account identifiers to verify."),
    address: AddressInput.describe("Address registered against the bank account."),
    person: PersonInput.describe("Account holder details."),
    regEntryId: z.string().uuid().describe("Registration entry the check belongs to."),
  })
  .strict();

export const SearchCompanyInput = z
  .object({
    companyNumber: z.string().optional().describe("Company registration number to search for."),
  })
  .strict();

export const GetCompanyInput = z
  .object({
    companyId: z.string().uuid().describe("Unique identifier of the company."),
  })
  .strict();

export const CheckCreditStatusInput = z
  .object({
    address: AddressInput.describe("Address to check."),
    person: PersonInput.describe("Person to check."),
    regEntryId: z.string().uuid().describe("Registration entry the check belongs to."),
  })
  .strict();

export const AddDataCheckInput = z
  .object({
    checkType: z
      .number()
      .int()
      .describe("0 = None, 1 = StandardAml, 2 = EnhancedAml, 3 = InternationalPepSanctions."),
    currentAddress: AddressInput.describe("Current address of the person."),
    person: PersonInput.describe("Person to run the data check against."),
    regEntryId: z.string().uuid().describe("Registration entry the check belongs to."),
  })
  .strict();

export const AddIdDocumentImageInput = z
  .object({
    documentType: z.number().int().describe("Numeric document type, e.g. 1 = Passport, 2 = DrivingLicence."),
    registrationId: z.string().uuid().describe("Unique identifier of the registration."),
    imageData: z.string().describe("Base64 encoded JPEG image of the document."),
    documentParameters: z
      .array(KeyValueItemInput)
      .optional()
      .describe("Additional key/value parameters for the document."),
  })
  .strict();

export const GetIdDocumentImagesInput = RegistrationBodyIdInput;

export const AddLivenessImageInput = ImageInput;

export const GetLivenessPerformedImageInput = RegistrationBodyIdInput;

export const GetLivenessImageInput = RegistrationBodyIdInput;

export const GetScanReportPdfInput = z
  .object({
    scanId: z.string().uuid().describe("Unique identifier of the scanned document."),
  })
  .strict();

export const AddSelfieImageInput = ImageInput;

export const GetSelfieImageInput = RegistrationBodyIdInput;

export const AddPropertyRegisterCheckInput = z
  .object({
    address: AddressInput.describe("Address to look up on the property register."),
    person: PersonInput.describe("Person to match against the property register."),
    regEntryId: z.string().uuid().describe("Registration entry the check belongs to."),
  })
  .strict();

export const GetPropertyRegisterCheckResultInput = z
  .object({
    id: z.string().uuid().describe("Unique identifier of the registration."),
  })
  .strict();

export const GetAllRegTypesInput = z.object({}).strict();

export const AddRegistrationInput = z
  .object({
    forename: z.string().min(1).describe("Forename of the person being registered."),
    surname: z.string().min(1).describe("Surname of the person being registered."),
    regTypeId: z.string().uuid().describe("Registration type to create."),
    sendSms: z.boolean().describe("Whether an SMS invitation should be sent."),
    middleName: z.string().optional().describe("Middle name of the person being registered."),
    emailAddress: z.string().optional().describe("Email address of the person being registered."),
    phoneNumber: z.string().optional().describe("Phone number of the person being registered."),
    diallingCode: z.string().optional().describe("International dialling code, e.g. +44."),
    referenceId: z.string().optional().describe("Caller supplied reference identifier."),
    sendEmail: z.boolean().optional().describe("Whether an email invitation should be sent."),
    provideWebJourneyLink: z.boolean().optional().describe("Return the web journey link in the response."),
    duplicateAcknowledgement: z.boolean().optional().describe("Acknowledge possible duplicate registrations."),
    significantPersonId: z.string().uuid().optional().describe("Significant person linked to the registration."),
    parameters: z.array(KeyValueItemInput).optional().describe("Custom registration parameters."),
    returnUrls: ReturnUrlsInput.optional().describe("Return URLs used by the web journey."),
    settings: RegistrationSettingsInput.optional().describe("Settings applied to the registration."),
  })
  .strict();

export const AddInstantRegistrationInput = z
  .object({
    regTypeId: z.string().uuid().describe("Registration type to create."),
    document: z.string().describe("Base64 encoded JPEG image of the ID document."),
    documentType: z.number().int().describe("Numeric document type, e.g. 1 = Passport."),
    forename: z.string().min(1).describe("Forename of the person being registered."),
    surname: z.string().min(1).describe("Surname of the person being registered."),
    middleName: z.string().optional().describe("Middle name of the person being registered."),
    selfie: z.string().optional().describe("Base64 encoded JPEG selfie image."),
    referenceId: z.string().optional().describe("Caller supplied reference identifier."),
    significantPersonId: z.string().uuid().optional().describe("Significant person linked to the registration."),
    documentParameters: z.array(KeyValueItemInput).optional().describe("Additional document parameters."),
    parameters: z.array(KeyValueItemInput).optional().describe("Custom registration parameters."),
  })
  .strict();

export const GetRegistrationSummariesByReferenceIdInput = z
  .object({
    referenceId: z.string().describe("Reference identifier supplied when the registration was created."),
  })
  .strict();

export const GetRegistrationSummaryByRegCodeInput = z
  .object({
    regCode: z.string().describe("Short unique registration code."),
  })
  .strict();

export const GetRegistrationSearchInput = z
  .object({
    pageNum: z.number().int().optional().describe("Zero-based page number to retrieve."),
    pageSize: z.number().int().optional().describe("Number of records per page, maximum 50."),
    forename: z.string().optional().describe("Search by forename."),
    surname: z.string().optional().describe("Search by surname."),
    email: z.string().optional().describe("Search by user email."),
    dob: z.string().optional().describe("Date of birth in yyyy-MM-dd format."),
  })
  .strict();

export const CheckSubmittedIdDocumentsInput = RegistrationIdInput;

export const UpdateContactDetailsInput = z
  .object({
    id: z.string().uuid().describe("Unique identifier of the registration."),
    forename: z.string().min(1).describe("Forename used for correspondence."),
    surname: z.string().min(1).describe("Surname used for correspondence."),
    middleName: z.string().optional().describe("Middle name used for correspondence."),
    email: z.string().optional().describe("Email address used for correspondence."),
    phoneNumber: z.string().optional().describe("Phone number used for correspondence."),
    diallingCode: z.string().optional().describe("International dialling code, e.g. +44."),
    deliveryMethod: z.number().int().optional().describe("0 = None, 1 = Email, 2 = Sms."),
  })
  .strict();

export const OverrideCheckStatusInput = z
  .object({
    id: z.string().uuid().describe("Unique identifier of the registration."),
    checkType: z.number().int().describe("Check to override, 1 = IdDocuments through 8 = RightToRent."),
    status: z.number().int().describe("0 = Unknown, 1 = Pass, 2 = Refer, 3 = Fail."),
    comment: z.string().describe("Justification recorded against the override."),
  })
  .strict();

export const GetRegistrationPdfExportInput = RegistrationIdInput;

export const GetRegistrationPdfExportSectionsInput = z
  .object({
    id: z.string().uuid().describe("Unique identifier of the registration."),
    Comments: z.boolean().optional().describe("Include the comments section."),
    ContactDetails: z.boolean().optional().describe("Include the contact details section."),
    StandardChecks: z.boolean().optional().describe("Include the standard checks section."),
    PepSanctionChecks: z.boolean().optional().describe("Include the PEP and sanctions section."),
    ProofOfOwnership: z.boolean().optional().describe("Include the proof of ownership section."),
    BankAccountCheck: z.boolean().optional().describe("Include the bank account check section."),
    CreditStatusCheck: z.boolean().optional().describe("Include the credit status check section."),
    Liveness: z.boolean().optional().describe("Include the liveness section."),
    ExcludeSelfie: z.boolean().optional().describe("Exclude the selfie image."),
    ExcludeIDDocuments: z.boolean().optional().describe("Exclude the ID documents."),
    DIATFSection: z.boolean().optional().describe("Include the DIATF section."),
  })
  .strict();

export const GetShareCodePdfExportInput = RegistrationIdInput;

export const ResendInvitationInput = RegistrationIdInput;

export const GetRegistrationSettingsInput = RegistrationIdInput;

export const UpdateRegistrationSettingsInput = z
  .object({
    id: z.string().uuid().describe("Unique identifier of the registration."),
    capturePersonalDetails: z.boolean().optional().describe("Capture personal details on the journey."),
    nameMatchRoutine: z.number().int().optional().describe("Fuzzy = 1, Strict = 2."),
    requiredChecks: z.array(z.number().int()).optional().describe("Check identifiers that must be performed."),
    skipEmailStep: z.boolean().optional().describe("Skip the email step of the journey."),
  })
  .strict();

export const UpdateRegistrationStatusInput = z
  .object({
    id: z.string().uuid().describe("Unique identifier of the registration."),
    status: z.number().int().describe("0 = Unknown, 1 = Submitted, 2 = Approved, 3 = Rejected, 4 = Exported, 6 = Invited."),
  })
  .strict();

export const GetRegistrationSummaryInput = RegistrationIdInput;

export const GetRegistrationSupportedIdDocumentsInput = RegistrationIdInput;

export const GetReportViewByReferenceIdInput = z
  .object({
    referenceId: z.string().describe("Reference identifier to search for."),
    canChangeStatus: z.boolean().optional().describe("Allow the viewer to change the status."),
    canVerify: z.boolean().optional().describe("Allow the viewer to verify the registration."),
    user: z.string().optional().describe("Name of the user opening the report view."),
  })
  .strict();

export const GetReportViewByRegistrationIdInput = z
  .object({
    registrationId: z.string().uuid().describe("Unique identifier of the registration."),
    canChangeStatus: z.boolean().optional().describe("Allow the viewer to change the status."),
    canVerify: z.boolean().optional().describe("Allow the viewer to verify the registration."),
    user: z.string().optional().describe("Name of the user opening the report view."),
  })
  .strict();

export const GetWebVerificationsByReferenceIdInput = z
  .object({
    referenceId: z.string().describe("Reference identifier to search for."),
    returnUrls: ReturnUrlsInput.optional().describe("Return URLs used by the web journey."),
  })
  .strict();

export const GetWebVerificationsByRegistrationIdInput = z
  .object({
    registrationId: z.string().uuid().describe("Unique identifier of the registration."),
    returnUrls: ReturnUrlsInput.optional().describe("Return URLs used by the web journey."),
  })
  .strict();

export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(tool: McpTool<TInput, TOutput>): McpTool<TInput, TOutput> {
  return tool;
}

function client(options: ClientOptions): CredasClient {
  return new CredasClient(options);
}

export function createVerifyBankAccountTool(options: ClientOptions = {}) {
  return defineTool({
    name: "verify_bank_account",
    description: "Verifies bank account details (sort code, account number, name and address) for a registration.",
    method: "POST",
    path: "/api/bank-accounts/verify",
    operationId: "Verify",
    inputSchema: VerifyBankAccountInput,
    handler: async (input: z.infer<typeof VerifyBankAccountInput>): Promise<BankAccountVerificationResponse> =>
      client(options).verifyBankAccount(input as BankAccountVerificationRequest),
  });
}

export function createSearchCompanyTool(options: ClientOptions = {}) {
  return defineTool({
    name: "search_company",
    description: "Searches for a company by registration number and returns its ownership structure.",
    method: "POST",
    path: "/api/companies",
    operationId: "SearchCompany",
    inputSchema: SearchCompanyInput,
    handler: async (input: z.infer<typeof SearchCompanyInput>): Promise<CompanyDetail> =>
      client(options).searchCompany(input.companyNumber),
  });
}

export function createGetCompanyTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_company",
    description: "Returns the details of a previously retrieved company by its identifier.",
    method: "GET",
    path: "/api/companies/{companyId}",
    operationId: "GetCompany",
    inputSchema: GetCompanyInput,
    handler: async (input: z.infer<typeof GetCompanyInput>): Promise<CompanyDetail> =>
      client(options).getCompany(input.companyId),
  });
}

export function createCheckCreditStatusTool(options: ClientOptions = {}) {
  return defineTool({
    name: "check_credit_status",
    description: "Checks bankruptcy, insolvency, county court judgements and company directorships for a person.",
    method: "POST",
    path: "/api/credit-status/perform",
    operationId: "CheckCreditStatus",
    inputSchema: CheckCreditStatusInput,
    handler: async (input: z.infer<typeof CheckCreditStatusInput>): Promise<StatusCheck> =>
      client(options).checkCreditStatus(input as StatusCheckRequest),
  });
}

export function createAddDataCheckTool(options: ClientOptions = {}) {
  return defineTool({
    name: "add_data_check",
    description: "Creates a new AML or PEP and sanctions data check against a registration.",
    method: "POST",
    path: "/api/datachecks",
    operationId: "AddDataCheck",
    inputSchema: AddDataCheckInput,
    handler: async (input: z.infer<typeof AddDataCheckInput>): Promise<AddDataCheckResponse> =>
      client(options).addDataCheck(input as AddDataCheckRequest),
  });
}

export function createAddIdDocumentImageTool(options: ClientOptions = {}) {
  return defineTool({
    name: "add_id_document_image",
    description: "Uploads an identity document image to a registration and returns the analysis result.",
    method: "POST",
    path: "/api/images/id-document",
    operationId: "AddIdDocumentImage",
    inputSchema: AddIdDocumentImageInput,
    handler: async (input: z.infer<typeof AddIdDocumentImageInput>): Promise<AddIdDocumentImageResponse> =>
      client(options).addIdDocumentImage(input as AddIdDocumentImageRequest),
  });
}

export function createGetIdDocumentImagesTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_id_document_images",
    description: "Returns all identity document images associated with a registration.",
    method: "GET",
    path: "/api/images/id-document/{registrationId}",
    operationId: "GetIdDocumentImages",
    inputSchema: GetIdDocumentImagesInput,
    handler: async (input: z.infer<typeof GetIdDocumentImagesInput>): Promise<IdDocumentImageResponse[]> =>
      client(options).getIdDocumentImages(input.registrationId),
  });
}

export function createAddLivenessImageTool(options: ClientOptions = {}) {
  return defineTool({
    name: "add_liveness_image",
    description: "Uploads a liveness (unique action process) image to a registration.",
    method: "POST",
    path: "/api/images/liveness",
    operationId: "AddLivenessImage",
    inputSchema: AddLivenessImageInput,
    handler: async (input: z.infer<typeof AddLivenessImageInput>): Promise<void> =>
      client(options).addLivenessImage(input as AddImageRequest),
  });
}

export function createGetLivenessPerformedImageTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_liveness_performed_image",
    description: "Returns the liveness performed image associated with a registration.",
    method: "GET",
    path: "/api/images/liveness-performed/{registrationId}",
    operationId: "GetLivenessPerformedImage",
    inputSchema: GetLivenessPerformedImageInput,
    handler: async (input: z.infer<typeof GetLivenessPerformedImageInput>): Promise<ImageUrlResponse> =>
      client(options).getLivenessPerformedImage(input.registrationId),
  });
}

export function createGetLivenessImageTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_liveness_image",
    description: "Returns the liveness action image associated with a registration.",
    method: "GET",
    path: "/api/images/liveness/{registrationId}",
    operationId: "GetLivenessImage",
    inputSchema: GetLivenessImageInput,
    handler: async (input: z.infer<typeof GetLivenessImageInput>): Promise<LivenessImageResponse> =>
      client(options).getLivenessImage(input.registrationId),
  });
}

export function createGetScanReportPdfTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_scan_report_pdf",
    description: "Returns a PDF report describing the analysis of a scanned document.",
    method: "GET",
    path: "/api/images/scan-report-pdf/{scanId}",
    operationId: "GetScanReportPdf",
    inputSchema: GetScanReportPdfInput,
    handler: async (input: z.infer<typeof GetScanReportPdfInput>): Promise<string> =>
      client(options).getScanReportPdf(input.scanId),
  });
}

export function createAddSelfieImageTool(options: ClientOptions = {}) {
  return defineTool({
    name: "add_selfie_image",
    description: "Uploads a selfie image to a registration and returns the liveness result.",
    method: "POST",
    path: "/api/images/selfie",
    operationId: "AddSelfieImage",
    inputSchema: AddSelfieImageInput,
    handler: async (input: z.infer<typeof AddSelfieImageInput>) =>
      client(options).addSelfieImage(input as AddImageRequest),
  });
}

export function createGetSelfieImageTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_selfie_image",
    description: "Returns the selfie image associated with a registration.",
    method: "GET",
    path: "/api/images/selfie/{registrationId}",
    operationId: "GetSelfieImage",
    inputSchema: GetSelfieImageInput,
    handler: async (input: z.infer<typeof GetSelfieImageInput>): Promise<ImageUrlResponse> =>
      client(options).getSelfieImage(input.registrationId),
  });
}

export function createAddPropertyRegisterCheckTool(options: ClientOptions = {}) {
  return defineTool({
    name: "add_property_register_check",
    description: "Creates a property register ownership check against a registration.",
    method: "POST",
    path: "/api/property-register",
    operationId: "AddPropertyRegisterCheck",
    inputSchema: AddPropertyRegisterCheckInput,
    handler: async (
      input: z.infer<typeof AddPropertyRegisterCheckInput>
    ): Promise<PropertyRegisterCheckResponse> =>
      client(options).addPropertyRegisterCheck(input as PropertyRegisterCheckRequest),
  });
}

export function createGetPropertyRegisterCheckResultTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_property_register_check_result",
    description: "Returns the property register check associated with a registration.",
    method: "GET",
    path: "/api/property-register/{id}",
    operationId: "GetPropertyRegisterCheckResult",
    inputSchema: GetPropertyRegisterCheckResultInput,
    handler: async (
      input: z.infer<typeof GetPropertyRegisterCheckResultInput>
    ): Promise<PropertyRegisterCheckResponse> => client(options).getPropertyRegisterCheckResult(input.id),
  });
}

export function createGetAllRegTypesTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_all_reg_types",
    description: "Returns every registration type available to the caller.",
    method: "GET",
    path: "/api/reg-types",
    operationId: "GetAll",
    inputSchema: GetAllRegTypesInput,
    handler: async (): Promise<RegType[]> => client(options).getAllRegTypes(),
  });
}

export function createAddRegistrationTool(options: ClientOptions = {}) {
  return defineTool({
    name: "add_registration",
    description: "Creates a new registration and optionally returns a web journey link.",
    method: "POST",
    path: "/api/registrations",
    operationId: "AddRegistration",
    inputSchema: AddRegistrationInput,
    handler: async (input: z.infer<typeof AddRegistrationInput>): Promise<AddRegistrationResponse> =>
      client(options).addRegistration(input as AddRegistrationRequest),
  });
}

export function createAddInstantRegistrationTool(options: ClientOptions = {}) {
  return defineTool({
    name: "add_instant_registration",
    description: "Creates a registration, an ID document and an optional selfie in a single call.",
    method: "POST",
    path: "/api/registrations/instant",
    operationId: "AddInstantRegistration",
    inputSchema: AddInstantRegistrationInput,
    handler: async (
      input: z.infer<typeof AddInstantRegistrationInput>
    ): Promise<AddInstantRegistrationResponse> =>
      client(options).addInstantRegistration(input as AddInstantRegistrationRequest),
  });
}

export function createGetRegistrationSummariesByReferenceIdTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_summaries_by_reference_id",
    description: "Finds registrations by the caller supplied reference identifier.",
    method: "GET",
    path: "/api/registrations/referenceid/{referenceId}/summary",
    operationId: "GetRegistrationSummariesByReferenceId",
    inputSchema: GetRegistrationSummariesByReferenceIdInput,
    handler: async (
      input: z.infer<typeof GetRegistrationSummariesByReferenceIdInput>
    ): Promise<RegistrationSummary[]> =>
      client(options).getRegistrationSummariesByReferenceId(input.referenceId),
  });
}

export function createGetRegistrationSummaryByRegCodeTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_summary_by_reg_code",
    description: "Finds a registration by its short registration code.",
    method: "GET",
    path: "/api/registrations/regcode/{regCode}/summary",
    operationId: "GetRegistrationSummaryByRegCode",
    inputSchema: GetRegistrationSummaryByRegCodeInput,
    handler: async (
      input: z.infer<typeof GetRegistrationSummaryByRegCodeInput>
    ): Promise<RegistrationSummary> => client(options).getRegistrationSummaryByRegCode(input.regCode),
  });
}

export function createGetRegistrationSearchTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_search",
    description: "Returns a paged registration list filtered by the supplied search criteria.",
    method: "GET",
    path: "/api/registrations/search",
    operationId: "GetRegistrationSearch",
    inputSchema: GetRegistrationSearchInput,
    handler: async (
      input: z.infer<typeof GetRegistrationSearchInput>
    ): Promise<PagedRegistrationSummary> =>
      client(options).getRegistrationSearch(input as RegistrationSearchQuery),
  });
}

export function createCheckSubmittedIdDocumentsTool(options: ClientOptions = {}) {
  return defineTool({
    name: "check_submitted_id_documents",
    description: "Checks whether the submitted ID documents are sufficient to complete a registration.",
    method: "GET",
    path: "/api/registrations/{id}/check-submitted-id-documents",
    operationId: "CheckSubmittedIdDocuments",
    inputSchema: CheckSubmittedIdDocumentsInput,
    handler: async (
      input: z.infer<typeof CheckSubmittedIdDocumentsInput>
    ): Promise<CheckSubmittedIdDocumentsResponse> =>
      client(options).checkSubmittedIdDocuments(input.id),
  });
}

export function createUpdateContactDetailsTool(options: ClientOptions = {}) {
  return defineTool({
    name: "update_contact_details",
    description: "Updates the contact details held against a registration.",
    method: "PUT",
    path: "/api/registrations/{id}/contact-details",
    operationId: "UpdateContactDetails",
    inputSchema: UpdateContactDetailsInput,
    handler: async (input: z.infer<typeof UpdateContactDetailsInput>): Promise<void> => {
      const { id, ...body } = input;
      return client(options).updateContactDetails(id, body as UpdateContactDetailsRequest);
    },
  });
}

export function createOverrideCheckStatusTool(options: ClientOptions = {}) {
  return defineTool({
    name: "override_check_status",
    description: "Overrides the outcome of a specific check on a registration.",
    method: "PUT",
    path: "/api/registrations/{id}/override-check-status",
    operationId: "OverrideCheckStatus",
    inputSchema: OverrideCheckStatusInput,
    handler: async (input: z.infer<typeof OverrideCheckStatusInput>): Promise<void> => {
      const { id, ...body } = input;
      return client(options).overrideCheckStatus(id, body as OverrideCheckStatusRequest);
    },
  });
}

export function createGetRegistrationPdfExportTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_pdf_export",
    description: "Returns a PDF export of a registration as a byte stream.",
    method: "GET",
    path: "/api/registrations/{id}/pdf-export",
    operationId: "GetRegistrationPdfExport",
    inputSchema: GetRegistrationPdfExportInput,
    handler: async (input: z.infer<typeof GetRegistrationPdfExportInput>): Promise<string> =>
      client(options).getRegistrationPdfExport(input.id),
  });
}

export function createGetRegistrationPdfExportSectionsTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_pdf_export_sections",
    description: "Returns a PDF report of a registration containing only the requested sections.",
    method: "GET",
    path: "/api/registrations/{id}/pdf-export-sections",
    operationId: "registration_pdf_export_sections",
    inputSchema: GetRegistrationPdfExportSectionsInput,
    handler: async (input: z.infer<typeof GetRegistrationPdfExportSectionsInput>): Promise<string> => {
      const { id, ...query } = input;
      return client(options).getRegistrationPdfExportSections(id, query as PdfSectionsQuery);
    },
  });
}

export function createGetShareCodePdfExportTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_share_code_pdf_export",
    description: "Returns the settlement status (share code) PDF for a registration.",
    method: "GET",
    path: "/api/registrations/{id}/pdf-settlement-status",
    operationId: "GetShareCodePdfExport",
    inputSchema: GetShareCodePdfExportInput,
    handler: async (input: z.infer<typeof GetShareCodePdfExportInput>): Promise<string> =>
      client(options).getShareCodePdfExport(input.id),
  });
}

export function createResendInvitationTool(options: ClientOptions = {}) {
  return defineTool({
    name: "resend_invitation",
    description: "Resends the invitation for a registration.",
    method: "POST",
    path: "/api/registrations/{id}/resend-invitation",
    operationId: "ResendInvitation",
    inputSchema: ResendInvitationInput,
    handler: async (input: z.infer<typeof ResendInvitationInput>): Promise<void> =>
      client(options).resendInvitation(input.id),
  });
}

export function createGetRegistrationSettingsTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_settings",
    description: "Returns the settings associated with a registration.",
    method: "GET",
    path: "/api/registrations/{id}/settings",
    operationId: "GetRegistrationSettings",
    inputSchema: GetRegistrationSettingsInput,
    handler: async (input: z.infer<typeof GetRegistrationSettingsInput>): Promise<RegistrationSettings> =>
      client(options).getRegistrationSettings(input.id),
  });
}

export function createUpdateRegistrationSettingsTool(options: ClientOptions = {}) {
  return defineTool({
    name: "update_registration_settings",
    description: "Updates the settings associated with a registration.",
    method: "PUT",
    path: "/api/registrations/{id}/settings",
    operationId: "UpdateRegistrationSettings",
    inputSchema: UpdateRegistrationSettingsInput,
    handler: async (input: z.infer<typeof UpdateRegistrationSettingsInput>): Promise<void> => {
      const { id, ...body } = input;
      return client(options).updateRegistrationSettings(id, body as RegistrationSettings);
    },
  });
}

export function createUpdateRegistrationStatusTool(options: ClientOptions = {}) {
  return defineTool({
    name: "update_registration_status",
    description: "Updates the status of a registration.",
    method: "PUT",
    path: "/api/registrations/{id}/status",
    operationId: "UpdateRegistrationStatus",
    inputSchema: UpdateRegistrationStatusInput,
    handler: async (input: z.infer<typeof UpdateRegistrationStatusInput>): Promise<void> => {
      const { id, status } = input;
      return client(options).updateRegistrationStatus(id, { status } as UpdateRegistrationStatusRequest);
    },
  });
}

export function createGetRegistrationSummaryTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_summary",
    description: "Returns the full summary of a registration by its identifier.",
    method: "GET",
    path: "/api/registrations/{id}/summary",
    operationId: "GetRegistrationSummary",
    inputSchema: GetRegistrationSummaryInput,
    handler: async (input: z.infer<typeof GetRegistrationSummaryInput>): Promise<RegistrationSummary> =>
      client(options).getRegistrationSummary(input.id),
  });
}

export function createGetRegistrationSupportedIdDocumentsTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_registration_supported_id_documents",
    description: "Lists the ID document types supported for a registration.",
    method: "GET",
    path: "/api/registrations/{id}/supported-id-documents",
    operationId: "GetRegistrationSupportedIdDocuments",
    inputSchema: GetRegistrationSupportedIdDocumentsInput,
    handler: async (
      input: z.infer<typeof GetRegistrationSupportedIdDocumentsInput>
    ): Promise<SupportedIdDocument[]> => client(options).getRegistrationSupportedIdDocuments(input.id),
  });
}

export function createGetReportViewByReferenceIdTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_report_view_by_reference_id",
    description: "Returns secure report view links for registrations matching a reference identifier.",
    method: "POST",
    path: "/api/report-view/by-referenceid",
    operationId: "GetReportViewByReferenceId",
    inputSchema: GetReportViewByReferenceIdInput,
    handler: async (
      input: z.infer<typeof GetReportViewByReferenceIdInput>
    ): Promise<GetReportViewResponse> =>
      client(options).getReportViewByReferenceId(input as GetReportViewByReferenceIdRequest),
  });
}

export function createGetReportViewByRegistrationIdTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_report_view_by_registration_id",
    description: "Returns a secure report view link for a registration identifier.",
    method: "POST",
    path: "/api/report-view/by-registrationid",
    operationId: "GetReportViewByRegistrationId",
    inputSchema: GetReportViewByRegistrationIdInput,
    handler: async (
      input: z.infer<typeof GetReportViewByRegistrationIdInput>
    ): Promise<GetReportViewResponse> =>
      client(options).getReportViewByRegistrationId(input as GetReportViewByRegistrationIdRequest),
  });
}

export function createGetWebVerificationsByReferenceIdTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_web_verifications_by_reference_id",
    description: "Returns secure web verification links for registrations matching a reference identifier.",
    method: "POST",
    path: "/api/web-verifications/by-referenceid",
    operationId: "GetWebVerificationsByReferenceId",
    inputSchema: GetWebVerificationsByReferenceIdInput,
    handler: async (
      input: z.infer<typeof GetWebVerificationsByReferenceIdInput>
    ): Promise<GetWebVerificationsResponse> =>
      client(options).getWebVerificationsByReferenceId(input as GetWebVerificationsByReferenceIdRequest),
  });
}

export function createGetWebVerificationsByRegistrationIdTool(options: ClientOptions = {}) {
  return defineTool({
    name: "get_web_verifications_by_registration_id",
    description: "Returns a secure web verification link for a registration identifier.",
    method: "POST",
    path: "/api/web-verifications/by-registrationid",
    operationId: "GetWebVerificationsByRegistrationId",
    inputSchema: GetWebVerificationsByRegistrationIdInput,
    handler: async (
      input: z.infer<typeof GetWebVerificationsByRegistrationIdInput>
    ): Promise<GetWebVerificationsResponse> =>
      client(options).getWebVerificationsByRegistrationId(input as GetWebVerificationsByRegistrationIdRequest),
  });
}

export const MCP_TOOLS = [
  createVerifyBankAccountTool(),
  createSearchCompanyTool(),
  createGetCompanyTool(),
  createCheckCreditStatusTool(),
  createAddDataCheckTool(),
  createAddIdDocumentImageTool(),
  createGetIdDocumentImagesTool(),
  createAddLivenessImageTool(),
  createGetLivenessPerformedImageTool(),
  createGetLivenessImageTool(),
  createGetScanReportPdfTool(),
  createAddSelfieImageTool(),
  createGetSelfieImageTool(),
  createAddPropertyRegisterCheckTool(),
  createGetPropertyRegisterCheckResultTool(),
  createGetAllRegTypesTool(),
  createAddRegistrationTool(),
  createAddInstantRegistrationTool(),
  createGetRegistrationSummariesByReferenceIdTool(),
  createGetRegistrationSummaryByRegCodeTool(),
  createGetRegistrationSearchTool(),
  createCheckSubmittedIdDocumentsTool(),
  createUpdateContactDetailsTool(),
  createOverrideCheckStatusTool(),
  createGetRegistrationPdfExportTool(),
  createGetRegistrationPdfExportSectionsTool(),
  createGetShareCodePdfExportTool(),
  createResendInvitationTool(),
  createGetRegistrationSettingsTool(),
  createUpdateRegistrationSettingsTool(),
  createUpdateRegistrationStatusTool(),
  createGetRegistrationSummaryTool(),
  createGetRegistrationSupportedIdDocumentsTool(),
  createGetReportViewByReferenceIdTool(),
  createGetReportViewByRegistrationIdTool(),
  createGetWebVerificationsByReferenceIdTool(),
  createGetWebVerificationsByRegistrationIdTool(),
];

export function findTool(name: string): (typeof MCP_TOOLS)[number] | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
