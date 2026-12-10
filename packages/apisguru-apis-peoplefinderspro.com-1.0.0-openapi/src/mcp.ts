import { z } from "zod";
import {
  PeopleFindersClient,
  type AddressAutocompleteRequest,
  type AddressAutocompleteResponse,
  type ClientOptions,
  type EmailEnrichRequest,
  type EnrichResponse,
  type IdentityVerifyResponse,
  type PhoneEnrichRequest,
  type SearchBody,
} from "./client.js";

const AddressSchema = z
  .object({
    addressLine1: z.string().optional().describe("House number, street name and unit, or PO box."),
    addressLine2: z.string().optional().describe("City and state, state, or ZIP code."),
  })
  .strict();

const SearchBodySchema = z
  .object({
    FirstName: z.string().optional().describe("First name."),
    MiddleName: z.string().optional().describe("Middle name or middle initial."),
    LastName: z.string().optional().describe("Last name."),
    Dob: z.string().optional().describe("Date of birth formatted MM/DD/YYYY."),
    Age: z.number().optional().describe("Age in years."),
    Address: AddressSchema.optional().describe("Address criteria used for matching."),
    PhoneNumber: z.string().optional().describe("Phone number, for example ###-###-####."),
    Email: z.string().optional().describe("E-mail address."),
  })
  .strict()
  .describe("At least two of name, phone, address or email are required by the service.");

export const AddressAutocompleteInput = z
  .object({
    Input: z.string().optional().describe("Partial address text, for example 1821 Q."),
  })
  .strict();

export const ContactEnrichInput = SearchBodySchema;

export const EmailEnrichInput = z
  .object({
    Email: z.string().optional().describe("E-mail address to enrich."),
  })
  .strict();

export const IdentityVerifyIdInput = SearchBodySchema;

export const PhoneEnrichInput = z
  .object({
    Phone: z.string().optional().describe("Phone number to enrich, for example (123) 456-7890."),
  })
  .strict();

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<unknown>;
}

export function createAddressAutocompleteTool(
  options: ClientOptions = {}
): McpTool<AddressAutocompleteRequest> {
  return {
    name: "address_autocomplete",
    description:
      "Suggest complete US addresses from a partial address fragment using the PeopleFindersPro address autocomplete search.",
    method: "POST",
    path: "/address/autocomplete",
    operationId: "addressAutocomplete",
    inputSchema: AddressAutocompleteInput,
    handler: async (input: AddressAutocompleteRequest): Promise<AddressAutocompleteResponse> => {
      const parsed = AddressAutocompleteInput.parse(input);
      return new PeopleFindersClient(options).addressAutocomplete(parsed);
    },
  };
}

export function createContactEnrichTool(options: ClientOptions = {}): McpTool<SearchBody> {
  return {
    name: "contact_enrich",
    description:
      "Enrich a person record from combined name, address, phone and email criteria, returning known addresses, phones and emails.",
    method: "POST",
    path: "/contact/enrich",
    operationId: "contactEnrich",
    inputSchema: ContactEnrichInput,
    handler: async (input: SearchBody): Promise<EnrichResponse> => {
      const parsed = ContactEnrichInput.parse(input);
      return new PeopleFindersClient(options).contactEnrich(parsed);
    },
  };
}

export function createEmailEnrichTool(options: ClientOptions = {}): McpTool<EmailEnrichRequest> {
  return {
    name: "email_enrich",
    description: "Enrich a person record from an e-mail address, returning the associated name and address.",
    method: "POST",
    path: "/email/enrich",
    operationId: "emailEnrich",
    inputSchema: EmailEnrichInput,
    handler: async (input: EmailEnrichRequest): Promise<EnrichResponse> => {
      const parsed = EmailEnrichInput.parse(input);
      return new PeopleFindersClient(options).emailEnrich(parsed);
    },
  };
}

export function createIdentityVerifyIdTool(options: ClientOptions = {}): McpTool<SearchBody> {
  return {
    name: "identity_verify_id",
    description:
      "Verify a claimed identity against SSN, name, phone, address and email criteria and return per-field match codes.",
    method: "POST",
    path: "/identity/verify_id",
    operationId: "identityVerifyId",
    inputSchema: IdentityVerifyIdInput,
    handler: async (input: SearchBody): Promise<IdentityVerifyResponse> => {
      const parsed = IdentityVerifyIdInput.parse(input);
      return new PeopleFindersClient(options).identityVerifyId(parsed);
    },
  };
}

export function createPhoneEnrichTool(options: ClientOptions = {}): McpTool<PhoneEnrichRequest> {
  return {
    name: "phone_enrich",
    description: "Enrich a person record from a phone number, returning caller name, address and e-mail.",
    method: "POST",
    path: "/phone/enrich",
    operationId: "phoneEnrich",
    inputSchema: PhoneEnrichInput,
    handler: async (input: PhoneEnrichRequest): Promise<EnrichResponse> => {
      const parsed = PhoneEnrichInput.parse(input);
      return new PeopleFindersClient(options).phoneEnrich(parsed);
    },
  };
}

export const MCP_TOOLS = [
  createAddressAutocompleteTool(),
  createContactEnrichTool(),
  createEmailEnrichTool(),
  createIdentityVerifyIdTool(),
  createPhoneEnrichTool(),
] as const;

export type AnyMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
