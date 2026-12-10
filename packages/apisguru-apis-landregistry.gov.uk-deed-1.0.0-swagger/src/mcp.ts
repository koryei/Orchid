import { z } from "zod";
import { DeedClient, type ClientOptions, type OperativeDeed } from "./client.js";

/** Non-blank string, matching the `^(?!\s*$).+` pattern used by the Deed API. */
const NonBlank = z.string().regex(/^(?!\s*$).+/, "must not be blank");

/** Personal details of a borrower, as required by the Deed API. */
export const PrivateIndividualNameSchema = z
  .object({
    surname: NonBlank.describe("Borrower surname."),
    forename: NonBlank.describe("Borrower forename."),
    middle_name: NonBlank.optional().describe("Borrower middle name, when present."),
    dob: z
      .string()
      .regex(/^(0[1-9]|[12][0-9]|3[01])[/-](0[1-9]|1[012])[/-]\d{4}$/, "expected DD/MM/YYYY or DD-MM-YYYY")
      .describe("Date of birth, for example 01/01/1980."),
    phone_number: z
      .string()
      .regex(/^(07\d{9})$/, "expected a UK mobile number starting 07 with 11 digits")
      .describe("UK mobile number, for example 07123456789."),
    address: z
      .string()
      .regex(/[A-Z]{1,2}[0-9R][0-9A-Z]? [0-9](?:[A-Z-245]|[^CIKMOV]){2}/, "expected a UK postcode")
      .describe("Postal address of the borrower, including the UK postcode."),
    gender: z.enum(["Male", "Female", "Not Specified"]).optional().describe("Borrower gender."),
  })
  .strict();

export type PrivateIndividualNameInput = z.infer<typeof PrivateIndividualNameSchema>;

/** Deed application body accepted by `POST /deed/`. */
export const DeedApplicationSchema = z
  .object({
    title_number: z
      .string()
      .regex(/^([A-Z]{0,3}[1-9][0-9]{0,5}|[0-9]{1,6}[ZT])$/, "expected a Land Registry title number")
      .describe("Unique Land Registry identifier for the registered estate, for example AGBN12345."),
    borrowers: z.array(PrivateIndividualNameSchema).min(1).describe("One or more borrowers named on the deed."),
    md_ref: z
      .string()
      .regex(/^e-MD([0-9]{5}|([0-9]{3,4}[A-Z]{1}))$/, "expected e-MD followed by 5 digits or 3-4 digits and a letter")
      .describe("Mortgage deed reference prefixed with e-, for example e-MD12345."),
    identity_checked: z
      .string()
      .regex(/^Y$/, "expected Y")
      .describe(
        "Confirmation that the borrower identity was established per Section 111 of the Network Access Agreement."
      ),
    property_address: NonBlank.describe(
      "Comma separated address of the property, for example 30 wakefield rd, plymouth, PL6 3WA."
    ),
  })
  .strict();

export type DeedApplicationInput = z.infer<typeof DeedApplicationSchema>;

/** Input accepted by the `add_deed` MCP tool. */
export const AddDeedInput = z
  .object({
    application: DeedApplicationSchema.describe("Deed application payload to submit."),
    serviceToken: z
      .string()
      .min(1)
      .optional()
      .describe("Optional bearer token forwarded in the Authorization header."),
  })
  .strict();

export type AddDeedInput = z.infer<typeof AddDeedInput>;

/** Input accepted by the `get_deed` MCP tool. */
export const GetDeedInput = z
  .object({
    deed_reference: z.string().min(1).describe("Unique reference of the deed returned when the deed was created."),
    serviceToken: z
      .string()
      .min(1)
      .optional()
      .describe("Optional bearer token forwarded in the Authorization header."),
  })
  .strict();

export type GetDeedInput = z.infer<typeof GetDeedInput>;

export interface DeedUrl {
  readonly deed_url: string;
  readonly status: number;
}

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export type DeedMcpTool = McpTool<AddDeedInput, DeedUrl> | McpTool<GetDeedInput, OperativeDeed>;

export function createAddDeedTool(options: ClientOptions = {}): McpTool<AddDeedInput, DeedUrl> {
  return {
    name: "add_deed",
    description:
      "Create a new Land Registry mortgage deed from a deed application and return the URL that retrieves the created deed.",
    method: "POST",
    path: "/deed/",
    operationId: "addDeed",
    inputSchema: AddDeedInput,
    handler: async (input: AddDeedInput): Promise<DeedUrl> => {
      const parsed = AddDeedInput.parse(input);
      const client = new DeedClient(options);
      const deedUrl = await client.addDeed(parsed.application, parsed.serviceToken);
      return { deed_url: deedUrl, status: 201 };
    },
  };
}

export function createGetDeedTool(options: ClientOptions = {}): McpTool<GetDeedInput, OperativeDeed> {
  return {
    name: "get_deed",
    description:
      "Retrieve an operative deed by reference, returning title number, property address, borrower details and deed clauses.",
    method: "GET",
    path: "/deed/{deed_reference}",
    operationId: "getDeed",
    inputSchema: GetDeedInput,
    handler: async (input: GetDeedInput): Promise<OperativeDeed> => {
      const parsed = GetDeedInput.parse(input);
      const client = new DeedClient(options);
      return client.getDeed(parsed.deed_reference, parsed.serviceToken);
    },
  };
}

export const MCP_TOOLS: readonly DeedMcpTool[] = [createAddDeedTool(), createGetDeedTool()];

export function findTool(name: string): DeedMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
