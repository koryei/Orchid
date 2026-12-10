import { z } from "zod";
import {
  RandommerClient,
  type ClientOptions,
  type JsonValue,
} from "./client.js";
import { findToolByName } from "./tools.js";

export const NumberValidationSchema = z
  .object({
    country: z.string().min(1).max(2).describe("ISO country code of the identity number."),
    number: z.string().min(1).max(100).describe("The VAT or identity number to validate."),
  })
  .strict();

export const TextDtoSchema = z
  .object({
    text: z.string().nullable().optional().describe("Text payload to process."),
  })
  .strict();

export const NameTypeSchema = z.enum(["firstname", "surname", "fullname"]);
export const IdTypeSchema = z.enum(["VAT", "SSN"]);
export const LoremTypeSchema = z.enum(["normal", "business"]);
export const TextTypeSchema = z.enum(["paragraphs", "words"]);
export const TextActionTypeSchema = z.enum(["Transform", "Replace"]);
export const CaseTypeSchema = z.enum(["LowerCase", "UpperCase", "SentenceCase", "TitleCase"]);

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<JsonValue>;
}

export function createGetCardTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      type: z.string().optional().describe("Optional card network type, for example visa."),
    })
    .strict();
  return {
    name: "get_card",
    description: "Generate a random credit card number, optionally constrained to a card type.",
    method: "GET",
    path: "/api/Card",
    operationId: "get_card",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getCard(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetCardTypesTool(options: ClientOptions = {}) {
  const schema = z.object({}).strict();
  return {
    name: "get_card_types",
    description: "List the card types supported by the Randommer card generator.",
    method: "GET",
    path: "/api/Card/Types",
    operationId: "get_card_types",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> => {
      schema.parse(input);
      return new RandommerClient(options).getCardTypes();
    },
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetFinanceCountriesTool(options: ClientOptions = {}) {
  const schema = z.object({}).strict();
  return {
    name: "get_finance_countries",
    description: "List the countries available to the finance endpoints (IBAN and VAT).",
    method: "GET",
    path: "/api/Finance/Countries",
    operationId: "get_finance_countries",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> => {
      schema.parse(input);
      return new RandommerClient(options).getFinanceCountries();
    },
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetCryptoAddressTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      cryptoType: z
        .string()
        .max(100)
        .optional()
        .describe("Crypto currency type, for example BTC or ETH."),
    })
    .strict();
  return {
    name: "get_crypto_address",
    description: "Generate a random crypto wallet address for a given crypto type.",
    method: "GET",
    path: "/api/Finance/CryptoAddress",
    operationId: "get_crypto_address",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getCryptoAddress(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetCryptoAddressTypesTool(options: ClientOptions = {}) {
  const schema = z.object({}).strict();
  return {
    name: "get_crypto_address_types",
    description: "List the crypto currencies supported by the crypto address generator.",
    method: "GET",
    path: "/api/Finance/CryptoAddress/Types",
    operationId: "get_crypto_address_types",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> => {
      schema.parse(input);
      return new RandommerClient(options).getCryptoAddressTypes();
    },
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetIbanTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      countryCode: z.string().min(1).max(2).describe("Two letter ISO country code, for example NL."),
    })
    .strict();
  return {
    name: "get_iban",
    description: "Generate a valid IBAN for a two letter country code.",
    method: "GET",
    path: "/api/Finance/Iban/{countryCode}",
    operationId: "get_iban_by_country_code",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getIban(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createValidateVatTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      country: z.string().min(1).describe("Country code used to validate the VAT number."),
      vat: z.string().min(1).describe("VAT number to validate."),
    })
    .strict();
  return {
    name: "validate_vat",
    description: "Validate a VAT number for a given country.",
    method: "POST",
    path: "/api/Finance/Vat/Validator",
    operationId: "validate_vat_number",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).validateVat(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetCulturesTool(options: ClientOptions = {}) {
  const schema = z.object({}).strict();
  return {
    name: "get_cultures",
    description: "List the cultures available to the miscellaneous generators.",
    method: "GET",
    path: "/api/Misc/Cultures",
    operationId: "get_cultures",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> => {
      schema.parse(input);
      return new RandommerClient(options).getCultures();
    },
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetRandomAddressTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      number: z.number().int().min(1).max(1000).describe("How many random addresses to generate."),
      culture: z
        .string()
        .max(100)
        .optional()
        .describe("Culture used to format the address, defaults to en."),
    })
    .strict();
  return {
    name: "get_random_address",
    description: "Generate random street addresses for a culture.",
    method: "GET",
    path: "/api/Misc/Random-Address",
    operationId: "get_random_address",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getRandomAddress(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetNamesTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      nameType: NameTypeSchema.describe("Kind of name to generate."),
      quantity: z.number().int().min(1).max(5000).describe("How many names to generate."),
    })
    .strict();
  return {
    name: "get_names",
    description: "Generate random first names, surnames or full names.",
    method: "GET",
    path: "/api/Name",
    operationId: "get_name",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getNames(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGenerateBrandNameTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      startingWords: z
        .string()
        .min(1)
        .max(100)
        .describe("Words the generated brand names should start from."),
    })
    .strict();
  return {
    name: "generate_brand_name",
    description: "Generate brand name suggestions from starting words.",
    method: "POST",
    path: "/api/Name/BrandName",
    operationId: "generate_brand_name",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).generateBrandName(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetBusinessNamesTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      number: z.number().int().min(1).max(1000).describe("How many business names to generate."),
      cultureCode: z
        .string()
        .optional()
        .describe("Culture code used to localize the business names, defaults to en_US."),
    })
    .strict();
  return {
    name: "get_business_names",
    description: "Generate business names for a specific culture.",
    method: "POST",
    path: "/api/Name/BusinessName",
    operationId: "get_business_names",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getBusinessNames(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetNameCulturesTool(options: ClientOptions = {}) {
  const schema = z.object({}).strict();
  return {
    name: "get_name_cultures",
    description: "List the cultures available to the name generators.",
    method: "GET",
    path: "/api/Name/Cultures",
    operationId: "get_name_cultures",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> => {
      schema.parse(input);
      return new RandommerClient(options).getNameCultures();
    },
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetNameSuggestionsTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      startingWords: z
        .string()
        .min(1)
        .max(100)
        .describe("Words the generated business name suggestions should start from."),
    })
    .strict();
  return {
    name: "get_name_suggestions",
    description: "Get business name suggestions from starting words.",
    method: "GET",
    path: "/api/Name/Suggestions",
    operationId: "get_name_suggestions",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getNameSuggestions(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetPhoneCountriesTool(options: ClientOptions = {}) {
  const schema = z.object({}).strict();
  return {
    name: "get_phone_countries",
    description: "List the countries available to the phone number generators.",
    method: "GET",
    path: "/api/Phone/Countries",
    operationId: "get_phone_countries",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> => {
      schema.parse(input);
      return new RandommerClient(options).getPhoneCountries();
    },
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGeneratePhoneNumbersTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      CountryCode: z.string().min(1).max(2).describe("Two letter country code."),
      Quantity: z.number().int().min(1).max(1000).describe("How many phone numbers to generate."),
    })
    .strict();
  return {
    name: "generate_phone_numbers",
    description: "Generate bulk telephone numbers for a country.",
    method: "GET",
    path: "/api/Phone/Generate",
    operationId: "generate_phone_numbers",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).generatePhoneNumbers(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetImeisTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      Quantity: z.number().int().min(1).max(1000).describe("How many IMEI numbers to generate."),
    })
    .strict();
  return {
    name: "get_imeis",
    description: "Generate bulk IMEI numbers.",
    method: "GET",
    path: "/api/Phone/IMEI",
    operationId: "get_imeis",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getImeis(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createValidatePhoneTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      telephone: z.string().min(1).max(25).describe("Phone number to validate."),
      CountryCode: z
        .string()
        .max(2)
        .optional()
        .describe("Two letter country code used to interpret the number."),
    })
    .strict();
  return {
    name: "validate_phone",
    description: "Validate a phone number, optionally for a specific country.",
    method: "GET",
    path: "/api/Phone/Validate",
    operationId: "validate_phone_number",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).validatePhone(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGenerateSocialNumberTool(options: ClientOptions = {}) {
  const schema = z.object({}).strict();
  return {
    name: "generate_social_number",
    description: "Generate a random social security number.",
    method: "GET",
    path: "/api/SocialNumber",
    operationId: "generate_social_number",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> => {
      schema.parse(input);
      return new RandommerClient(options).generateSocialNumber();
    },
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createValidateSocialNumberTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      idType: IdTypeSchema.describe("Identity number kind to validate."),
      body: NumberValidationSchema.describe("Country and number to validate."),
    })
    .strict();
  return {
    name: "validate_social_number",
    description: "Validate a VAT or social security number.",
    method: "POST",
    path: "/api/SocialNumber",
    operationId: "validate_social_number",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).validateSocialNumber(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createHumanizeTextTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      body: TextDtoSchema.describe("Text to humanize."),
    })
    .strict();
  return {
    name: "humanize_text",
    description: "Rewrite machine generated text so it reads naturally.",
    method: "POST",
    path: "/api/Text/Humanize",
    operationId: "humanize_text",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).humanizeText(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGenerateLoremIpsumTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      loremType: LoremTypeSchema.describe("Style of lorem ipsum output."),
      type: TextTypeSchema.describe("Whether to return paragraphs or words."),
      number: z.number().int().min(1).max(2147483647).describe("How much text to generate."),
    })
    .strict();
  return {
    name: "generate_lorem_ipsum",
    description: "Generate lorem ipsum placeholder text.",
    method: "GET",
    path: "/api/Text/LoremIpsum",
    operationId: "generate_lorem_ipsum",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).generateLoremIpsum(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGeneratePasswordTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      length: z.number().int().min(3).max(250).describe("Password length."),
      hasDigits: z.boolean().describe("Include digits."),
      hasUppercase: z.boolean().describe("Include uppercase letters."),
      hasSpecial: z.boolean().describe("Include special characters."),
    })
    .strict();
  return {
    name: "generate_password",
    description: "Generate a random password with the requested character classes.",
    method: "GET",
    path: "/api/Text/Password",
    operationId: "generate_password",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).generatePassword(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createGetReviewsTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      product: z.string().min(1).max(50).describe("Product to review."),
      quantity: z.number().int().min(1).max(500).describe("How many reviews to generate, max 500."),
    })
    .strict();
  return {
    name: "get_reviews",
    description: "Generate product reviews for a product.",
    method: "POST",
    path: "/api/Text/Review",
    operationId: "get_reviews",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).getReviews(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export function createTransformTextTool(options: ClientOptions = {}) {
  const schema = z
    .object({
      textActionType: TextActionTypeSchema.describe("Transform or replace action."),
      caseType: CaseTypeSchema.optional().describe("Case conversion to apply."),
      find: z.string().optional().describe("Substring to find when replacing."),
      replace: z.string().optional().describe("Replacement substring."),
      body: TextDtoSchema.describe("Text to transform."),
    })
    .strict();
  return {
    name: "transform_text",
    description: "Transform text by case conversion or find and replace.",
    method: "POST",
    path: "/api/Text/Transform",
    operationId: "transform_text",
    inputSchema: schema,
    handler: async (input: z.infer<typeof schema>): Promise<JsonValue> =>
      new RandommerClient(options).transformText(schema.parse(input)),
  } satisfies McpTool<z.infer<typeof schema>>;
}

export const MCP_TOOLS = [
  createGetCardTool(),
  createGetCardTypesTool(),
  createGetFinanceCountriesTool(),
  createGetCryptoAddressTool(),
  createGetCryptoAddressTypesTool(),
  createGetIbanTool(),
  createValidateVatTool(),
  createGetCulturesTool(),
  createGetRandomAddressTool(),
  createGetNamesTool(),
  createGenerateBrandNameTool(),
  createGetBusinessNamesTool(),
  createGetNameCulturesTool(),
  createGetNameSuggestionsTool(),
  createGetPhoneCountriesTool(),
  createGeneratePhoneNumbersTool(),
  createGetImeisTool(),
  createValidatePhoneTool(),
  createGenerateSocialNumberTool(),
  createValidateSocialNumberTool(),
  createHumanizeTextTool(),
  createGenerateLoremIpsumTool(),
  createGeneratePasswordTool(),
  createGetReviewsTool(),
  createTransformTextTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return findToolByName(MCP_TOOLS, name);
}
