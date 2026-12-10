/**
 * Semantic MCP server for the ATO Business Registries REST API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link BusinessRegistriesClient}.
 */
import { z } from "zod";
import {
  BusinessRegistriesClient,
  type BusinessName,
  type ClientConfig,
  type ElectronicAddress,
  type Individual,
  type IndividualAddress,
  type IndividualName,
  type License,
  type Organisation,
  type OrganisationAddress,
  type OrganisationName,
  type PartyRole,
  type RegisteredIdentifier,
} from "./client.js";

const partyId = z.string().min(1).describe("The party identifier (individual or organisation).");
const isoDate = z.string().min(1).describe("An ISO 8601 date, for example 1979-01-13.");
const isoDateTime = z.string().min(1).describe("An ISO 8601 timestamp, for example 1979-01-13T09:05:06+10:00.");

const emptySchema = z.object({}).strict();

const individualAddressSchema: z.ZodType<IndividualAddress, z.ZodTypeDef, unknown> = z
  .object({
    addressType: z
      .enum(["Mailing", "Principal Place of Business", "Principal Place of Residence"])
      .optional()
      .describe("The address type."),
    city: z.string().optional(),
    country: z.string().optional(),
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    line1: z.string().optional(),
    line2: z.string().optional(),
    line3: z.string().optional(),
    name: z.string().optional(),
    postalCode: z.string().optional(),
    suburb: z.string().optional(),
    toDate: isoDateTime.optional(),
  })
  .strict();

const organisationAddressSchema: z.ZodType<OrganisationAddress, z.ZodTypeDef, unknown> = z
  .object({
    addressType: z.enum(["Mailing", "Principal Place of Business"]).optional().describe("The address type."),
    city: z.string().optional(),
    country: z.string().optional(),
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    line1: z.string().optional(),
    line2: z.string().optional(),
    line3: z.string().optional(),
    name: z.string().optional(),
    postalCode: z.string().optional(),
    suburb: z.string().optional(),
    toDate: isoDateTime.optional(),
  })
  .strict();

const electronicAddressSchema: z.ZodType<ElectronicAddress, z.ZodTypeDef, unknown> = z
  .object({
    areaCode: z.string().optional().describe("The area code, for example 02."),
    countryPrefix: z.string().optional().describe("The country prefix, for example 61."),
    electronicAddressType: z.enum(["Email", "Fax", "Landline", "Mobile", "Website"]).optional(),
    email: z.string().optional().describe("The email address."),
    extension: z.string().optional().describe("The extension number."),
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    number: z.string().optional().describe("The phone number."),
    toDate: isoDateTime.optional(),
    url: z.string().optional().describe("The website address."),
  })
  .strict();

const businessNameSchema: z.ZodType<BusinessName, z.ZodTypeDef, unknown> = z
  .object({
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    lifecycleState: z
      .enum(["Approved", "Expired", "Issued", "Pending Approval", "Suspended"])
      .optional()
      .describe("The business name's lifecycle state."),
    name: z.string().optional().describe("The business name."),
    toDate: isoDateTime.optional(),
  })
  .strict();

const licenseSchema: z.ZodType<License, z.ZodTypeDef, unknown> = z
  .object({
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    licenseType: z.enum(["Australian Financial Services License", "License 2B"]).optional(),
    lifecycleState: z
      .enum(["Approved", "Expired", "Issued", "Pending Approval", "Suspended"])
      .optional()
      .describe("The license lifecycle state."),
    toDate: isoDateTime.optional(),
  })
  .strict();

const partyRoleSchema: z.ZodType<PartyRole, z.ZodTypeDef, unknown> = z
  .object({
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    partyRoleType: z.enum(["Director", "Employee", "Member", "Partner", "Trustee"]).optional(),
    relatedPartyId: z.string().min(1).describe("The related party's unique identifier."),
    relatedPartyRoleType: z
      .enum(["Association", "Company", "Employer", "Organisation", "Partnership", "Trust"])
      .optional(),
    relationshipType: z.enum(["Directorship", "Employment", "Membership", "Partnership", "Trusteeship"]),
    toDate: isoDateTime.optional(),
  })
  .strict();

const individualNameSchema: z.ZodType<IndividualName, z.ZodTypeDef, unknown> = z
  .object({
    direction: z.enum(["left-to-right", "right-to-left"]).optional(),
    familyName: z.string().optional(),
    formalSalutation: z.string().optional(),
    fromDate: isoDateTime.optional(),
    givenName: z.string().optional(),
    id: z.string().optional(),
    informalSalutation: z.string().optional(),
    middleName: z.string().optional(),
    namePrefix: z.enum(["Mr", "Ms"]).optional(),
    nameSuffix: z.string().optional(),
    nameType: z.enum(["Alias", "Principal Name"]).optional(),
    toDate: isoDateTime.optional(),
  })
  .strict();

const individualSchema: z.ZodType<Individual, z.ZodTypeDef, unknown> = z
  .object({
    addresses: z.array(individualAddressSchema).optional(),
    dateOfBirth: isoDate,
    electronicAddresses: z.array(electronicAddressSchema).optional(),
    fromDate: isoDateTime.optional(),
    gender: z.enum(["Female", "Male", "Not Applicable", "Not Known"]).optional(),
    id: z.string().optional(),
    names: z.array(individualNameSchema).optional(),
    placeOfBirth: z.string().min(1).describe("The individual's place of birth."),
    toDate: isoDateTime.optional(),
  })
  .strict();

const organisationNameSchema: z.ZodType<OrganisationName, z.ZodTypeDef, unknown> = z
  .object({
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    name: z.string().optional().describe("The organisation's name."),
    toDate: isoDateTime.optional(),
  })
  .strict();

const registeredIdentifierSchema: z.ZodType<RegisteredIdentifier, z.ZodTypeDef, unknown> = z
  .object({
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    identifier: z.string().optional().describe("The registered identifier."),
    identifierType: z.enum(["ACN", "ABN"]).optional(),
    toDate: isoDateTime.optional(),
  })
  .strict();

const organisationSchema: z.ZodType<Organisation, z.ZodTypeDef, unknown> = z
  .object({
    addresses: z.array(organisationAddressSchema).optional(),
    electronicAddresses: z.array(electronicAddressSchema).optional(),
    establishmentDate: isoDate,
    fromDate: isoDateTime.optional(),
    id: z.string().optional(),
    legalEntityType: z.enum(["Company", "Partnership", "Trust", "Joint Venture"]),
    names: z.array(organisationNameSchema).optional(),
    registeredIdentifiers: z.array(registeredIdentifierSchema).optional(),
    toDate: isoDateTime.optional(),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: BusinessRegistriesClient;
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

function tool<TInput, TOutput>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>,
  handler: (input: TInput, context: McpToolContext) => Promise<TOutput>
): McpTool {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input, context) => handler(inputSchema.parse(input), context),
  };
}

function simpleGet<T>(
  name: string,
  description: string,
  path: string,
  operationId: string,
  call: (client: BusinessRegistriesClient) => Promise<T>
): McpTool {
  return tool(name, description, "GET", path, operationId, emptySchema, (_input, { client }) => call(client));
}

interface PartyResourceConfig<TBody> {
  readonly kind: "individuals" | "organisations";
  readonly slug: string;
  readonly resource: string;
  readonly idName: string;
  readonly idLabel: string;
  readonly label: string;
  readonly bodySchema: z.ZodType<TBody, z.ZodTypeDef, unknown>;
  readonly ops: {
    readonly list: (client: BusinessRegistriesClient, partyId: string) => Promise<unknown>;
    readonly create: (client: BusinessRegistriesClient, partyId: string, body: TBody) => Promise<unknown>;
    readonly get: (client: BusinessRegistriesClient, partyId: string, id: string) => Promise<unknown>;
    readonly update: (client: BusinessRegistriesClient, partyId: string, id: string, body: TBody) => Promise<unknown>;
    readonly remove: (client: BusinessRegistriesClient, partyId: string, id: string) => Promise<unknown>;
  };
}

function partyResourceTools<TBody>(cfg: PartyResourceConfig<TBody>): McpTool[] {
  const base = `/${cfg.kind}/{partyId}/${cfg.resource}`;
  const item = `${base}/{${cfg.idName}}`;
  const suffix = `${cfg.slug.charAt(0).toUpperCase()}${cfg.slug.slice(1)}`;
  const idSchema = z.string().min(1).describe(cfg.idLabel);

  const createSchema = z.object({ partyId, body: cfg.bodySchema }).strict() as z.ZodType<
    { partyId: string; body: TBody },
    z.ZodTypeDef,
    unknown
  >;
  const updateSchema = z.object({ partyId, id: idSchema, body: cfg.bodySchema }).strict() as z.ZodType<
    { partyId: string; id: string; body: TBody },
    z.ZodTypeDef,
    unknown
  >;

  return [
    tool(
      `${cfg.slug}List`,
      `Retrieve a list of ${cfg.label}s for a party.`,
      "GET",
      base,
      `list${suffix}`,
      z.object({ partyId }).strict(),
      (input: { partyId: string }, { client }) => cfg.ops.list(client, input.partyId)
    ),
    tool(
      `${cfg.slug}Create`,
      `Create a ${cfg.label} for a party.`,
      "POST",
      base,
      `create${suffix}`,
      createSchema,
      (input: { partyId: string; body: TBody }, { client }) => cfg.ops.create(client, input.partyId, input.body)
    ),
    tool(
      `${cfg.slug}Get`,
      `Retrieve a single ${cfg.label} for a party.`,
      "GET",
      item,
      `get${suffix}`,
      z.object({ partyId, id: idSchema }).strict(),
      (input: { partyId: string; id: string }, { client }) => cfg.ops.get(client, input.partyId, input.id)
    ),
    tool(
      `${cfg.slug}Update`,
      `Update a single ${cfg.label} for a party.`,
      "PUT",
      item,
      `update${suffix}`,
      updateSchema,
      (input: { partyId: string; id: string; body: TBody }, { client }) =>
        cfg.ops.update(client, input.partyId, input.id, input.body)
    ),
    tool(
      `${cfg.slug}Delete`,
      `Delete a single ${cfg.label} for a party.`,
      "DELETE",
      item,
      `delete${suffix}`,
      z.object({ partyId, id: idSchema }).strict(),
      (input: { partyId: string; id: string }, { client }) => cfg.ops.remove(client, input.partyId, input.id)
    ),
  ];
}

const PARTY_RESOURCE_TOOLS: readonly McpTool[] = [
  ...partyResourceTools<IndividualAddress>({
    kind: "individuals",
    slug: "individualAddress",
    resource: "addresses",
    idName: "addressId",
    idLabel: "The address identifier.",
    label: "individual address",
    bodySchema: individualAddressSchema,
    ops: {
      list: (c, p) => c.listIndividualAddresses(p),
      create: (c, p, b) => c.createIndividualAddress(p, b),
      get: (c, p, id) => c.getIndividualAddress(p, id),
      update: (c, p, id, b) => c.updateIndividualAddress(p, id, b),
      remove: (c, p, id) => c.deleteIndividualAddress(p, id),
    },
  }),
  ...partyResourceTools<BusinessName>({
    kind: "individuals",
    slug: "individualBusinessName",
    resource: "business-names",
    idName: "productId",
    idLabel: "The product identifier.",
    label: "individual business name",
    bodySchema: businessNameSchema,
    ops: {
      list: (c, p) => c.listIndividualBusinessNames(p),
      create: (c, p, b) => c.createIndividualBusinessName(p, b),
      get: (c, p, id) => c.getIndividualBusinessName(p, id),
      update: (c, p, id, b) => c.updateIndividualBusinessName(p, id, b),
      remove: (c, p, id) => c.deleteIndividualBusinessName(p, id),
    },
  }),
  ...partyResourceTools<ElectronicAddress>({
    kind: "individuals",
    slug: "individualElectronicAddress",
    resource: "electronic-addresses",
    idName: "addressId",
    idLabel: "The electronic address identifier.",
    label: "individual electronic address",
    bodySchema: electronicAddressSchema,
    ops: {
      list: (c, p) => c.listIndividualElectronicAddresses(p),
      create: (c, p, b) => c.createIndividualElectronicAddress(p, b),
      get: (c, p, id) => c.getIndividualElectronicAddress(p, id),
      update: (c, p, id, b) => c.updateIndividualElectronicAddress(p, id, b),
      remove: (c, p, id) => c.deleteIndividualElectronicAddress(p, id),
    },
  }),
  ...partyResourceTools<License>({
    kind: "individuals",
    slug: "individualLicense",
    resource: "licenses",
    idName: "productId",
    idLabel: "The product identifier.",
    label: "individual license",
    bodySchema: licenseSchema,
    ops: {
      list: (c, p) => c.listIndividualLicenses(p),
      create: (c, p, b) => c.createIndividualLicense(p, b),
      get: (c, p, id) => c.getIndividualLicense(p, id),
      update: (c, p, id, b) => c.updateIndividualLicense(p, id, b),
      remove: (c, p, id) => c.deleteIndividualLicense(p, id),
    },
  }),
  ...partyResourceTools<PartyRole>({
    kind: "individuals",
    slug: "individualRole",
    resource: "roles",
    idName: "roleId",
    idLabel: "The role identifier.",
    label: "individual role",
    bodySchema: partyRoleSchema,
    ops: {
      list: (c, p) => c.listIndividualRoles(p),
      create: (c, p, b) => c.createIndividualRole(p, b),
      get: (c, p, id) => c.getIndividualRole(p, id),
      update: (c, p, id, b) => c.updateIndividualRole(p, id, b),
      remove: (c, p, id) => c.deleteIndividualRole(p, id),
    },
  }),
  ...partyResourceTools<OrganisationAddress>({
    kind: "organisations",
    slug: "organisationAddress",
    resource: "addresses",
    idName: "addressId",
    idLabel: "The address identifier.",
    label: "organisation address",
    bodySchema: organisationAddressSchema,
    ops: {
      list: (c, p) => c.listOrganisationAddresses(p),
      create: (c, p, b) => c.createOrganisationAddress(p, b),
      get: (c, p, id) => c.getOrganisationAddress(p, id),
      update: (c, p, id, b) => c.updateOrganisationAddress(p, id, b),
      remove: (c, p, id) => c.deleteOrganisationAddress(p, id),
    },
  }),
  ...partyResourceTools<BusinessName>({
    kind: "organisations",
    slug: "organisationBusinessName",
    resource: "business-names",
    idName: "productId",
    idLabel: "The product identifier.",
    label: "organisation business name",
    bodySchema: businessNameSchema,
    ops: {
      list: (c, p) => c.listOrganisationBusinessNames(p),
      create: (c, p, b) => c.createOrganisationBusinessName(p, b),
      get: (c, p, id) => c.getOrganisationBusinessName(p, id),
      update: (c, p, id, b) => c.updateOrganisationBusinessName(p, id, b),
      remove: (c, p, id) => c.deleteOrganisationBusinessName(p, id),
    },
  }),
  ...partyResourceTools<ElectronicAddress>({
    kind: "organisations",
    slug: "organisationElectronicAddress",
    resource: "electronic-addresses",
    idName: "addressId",
    idLabel: "The electronic address identifier.",
    label: "organisation electronic address",
    bodySchema: electronicAddressSchema,
    ops: {
      list: (c, p) => c.listOrganisationElectronicAddresses(p),
      create: (c, p, b) => c.createOrganisationElectronicAddress(p, b),
      get: (c, p, id) => c.getOrganisationElectronicAddress(p, id),
      update: (c, p, id, b) => c.updateOrganisationElectronicAddress(p, id, b),
      remove: (c, p, id) => c.deleteOrganisationElectronicAddress(p, id),
    },
  }),
  ...partyResourceTools<License>({
    kind: "organisations",
    slug: "organisationLicense",
    resource: "licenses",
    idName: "productId",
    idLabel: "The product identifier.",
    label: "organisation license",
    bodySchema: licenseSchema,
    ops: {
      list: (c, p) => c.listOrganisationLicenses(p),
      create: (c, p, b) => c.createOrganisationLicense(p, b),
      get: (c, p, id) => c.getOrganisationLicense(p, id),
      update: (c, p, id, b) => c.updateOrganisationLicense(p, id, b),
      remove: (c, p, id) => c.deleteOrganisationLicense(p, id),
    },
  }),
  ...partyResourceTools<PartyRole>({
    kind: "organisations",
    slug: "organisationRole",
    resource: "roles",
    idName: "roleId",
    idLabel: "The role identifier.",
    label: "organisation role",
    bodySchema: partyRoleSchema,
    ops: {
      list: (c, p) => c.listOrganisationRoles(p),
      create: (c, p, b) => c.createOrganisationRole(p, b),
      get: (c, p, id) => c.getOrganisationRole(p, id),
      update: (c, p, id, b) => c.updateOrganisationRole(p, id, b),
      remove: (c, p, id) => c.deleteOrganisationRole(p, id),
    },
  }),
];

const BASE_TOOLS: readonly McpTool[] = [
  simpleGet("ato_listBusinessNames", "Retrieve a list of business names.", "/business-names", "listBusinessNames", (c) =>
    c.listBusinessNames()
  ),
  simpleGet("ato_listLicenses", "Retrieve a list of licenses.", "/licenses", "listLicenses", (c) => c.listLicenses()),
  simpleGet("ato_listAddressTypes", "Retrieve a list of address types.", "/classifications/address-types", "listAddressTypes", (c) =>
    c.listAddressTypes()
  ),
  simpleGet(
    "ato_listBusinessNameLifecycleStates",
    "Retrieve a list of business name lifecycle states.",
    "/classifications/business-name-lifecycle-states",
    "listBusinessNameLifecycleStates",
    (c) => c.listBusinessNameLifecycleStates()
  ),
  simpleGet(
    "ato_listElectronicAddressTypes",
    "Retrieve a list of electronic address types.",
    "/classifications/electronic-address-types",
    "listElectronicAddressTypes",
    (c) => c.listElectronicAddressTypes()
  ),
  simpleGet("ato_listGenders", "Retrieve a list of genders.", "/classifications/genders", "listGenders", (c) => c.listGenders()),
  simpleGet("ato_listLegalEntityTypes", "Retrieve a list of legal entity types.", "/classifications/legal-entity-types", "listLegalEntityTypes", (c) =>
    c.listLegalEntityTypes()
  ),
  simpleGet(
    "ato_listLicenseLifecycleStates",
    "Retrieve a list of license lifecycle states.",
    "/classifications/license-lifecycle-states",
    "listLicenseLifecycleStates",
    (c) => c.listLicenseLifecycleStates()
  ),
  simpleGet("ato_listLicenseTypes", "Retrieve a list of license types.", "/classifications/license-types", "listLicenseTypes", (c) =>
    c.listLicenseTypes()
  ),
  simpleGet("ato_listNameDirections", "Retrieve a list of name directions.", "/classifications/name-directions", "listNameDirections", (c) =>
    c.listNameDirections()
  ),
  simpleGet("ato_listNamePrefixes", "Retrieve a list of name prefixes.", "/classifications/name-prefixes", "listNamePrefixes", (c) =>
    c.listNamePrefixes()
  ),
  simpleGet("ato_listNameTypes", "Retrieve a list of name types.", "/classifications/name-types", "listNameTypes", (c) =>
    c.listNameTypes()
  ),
  simpleGet(
    "ato_listRegisteredIdentifierTypes",
    "Retrieve a list of registered identifier types.",
    "/classifications/registered-identifier-types",
    "listRegisteredIdentifierTypes",
    (c) => c.listRegisteredIdentifierTypes()
  ),
  simpleGet("ato_listRoleTypes", "Retrieve a list of role types.", "/classifications/roles", "listRoleTypes", (c) => c.listRoleTypes()),
  tool(
    "ato_individualList",
    "Retrieve a list of individuals, optionally filtered by date or place of birth.",
    "GET",
    "/individuals",
    "listIndividuals",
    z
      .object({
        dateOfBirth: isoDate.optional(),
        placeOfBirth: z.string().optional().describe("The individual's place of birth."),
      })
      .strict(),
    (input: { dateOfBirth?: string; placeOfBirth?: string }, { client }) => client.listIndividuals(input)
  ),
  tool(
    "ato_individualCreate",
    "Create an individual.",
    "POST",
    "/individuals",
    "createIndividual",
    z.object({ body: individualSchema }).strict(),
    (input: { body: Individual }, { client }) => client.createIndividual(input.body)
  ),
  tool(
    "ato_individualGet",
    "Retrieve an individual with the specified identifier.",
    "GET",
    "/individuals/{partyId}",
    "getIndividual",
    z.object({ partyId }).strict(),
    (input: { partyId: string }, { client }) => client.getIndividual(input.partyId)
  ),
  tool(
    "ato_individualUpdate",
    "Update an individual.",
    "PUT",
    "/individuals/{partyId}",
    "updateIndividual",
    z.object({ partyId, body: individualSchema }).strict(),
    (input: { partyId: string; body: Individual }, { client }) => client.updateIndividual(input.partyId, input.body)
  ),
  tool(
    "ato_individualDelete",
    "Delete an individual with the specified identifier.",
    "DELETE",
    "/individuals/{partyId}",
    "deleteIndividual",
    z.object({ partyId }).strict(),
    (input: { partyId: string }, { client }) => client.deleteIndividual(input.partyId)
  ),
  tool(
    "ato_organisationList",
    "Retrieve a list of organisations, optionally filtered by registered identifier.",
    "GET",
    "/organisations",
    "listOrganisations",
    z
      .object({
        registeredIdentifier: z.string().optional().describe("The registered identifier type, for example ACN or ABN."),
        identifier: z.string().optional().describe("The identifier value, for example 123456789."),
      })
      .strict(),
    (input: { registeredIdentifier?: string; identifier?: string }, { client }) => client.listOrganisations(input)
  ),
  tool(
    "ato_organisationCreate",
    "Create an organisation.",
    "POST",
    "/organisations",
    "createOrganisation",
    z.object({ body: organisationSchema }).strict(),
    (input: { body: Organisation }, { client }) => client.createOrganisation(input.body)
  ),
  tool(
    "ato_organisationGet",
    "Retrieve an organisation with the specified identifier.",
    "GET",
    "/organisations/{partyId}",
    "getOrganisation",
    z.object({ partyId }).strict(),
    (input: { partyId: string }, { client }) => client.getOrganisation(input.partyId)
  ),
  tool(
    "ato_organisationUpdate",
    "Update an organisation.",
    "PUT",
    "/organisations/{partyId}",
    "updateOrganisation",
    z.object({ partyId, body: organisationSchema }).strict(),
    (input: { partyId: string; body: Organisation }, { client }) => client.updateOrganisation(input.partyId, input.body)
  ),
  tool(
    "ato_organisationDelete",
    "Delete an organisation with the specified identifier.",
    "DELETE",
    "/organisations/{partyId}",
    "deleteOrganisation",
    z.object({ partyId }).strict(),
    (input: { partyId: string }, { client }) => client.deleteOrganisation(input.partyId)
  ),
];

export const MCP_TOOLS: readonly McpTool[] = [...BASE_TOOLS, ...PARTY_RESOURCE_TOOLS];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new BusinessRegistriesClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const found = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`Unknown MCP tool: ${name}`);
  return found.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    inputSchema: entry.inputSchema,
  }));
}
