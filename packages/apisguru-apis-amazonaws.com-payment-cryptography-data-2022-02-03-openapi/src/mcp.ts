/**
 * Semantic MCP server for the AWS Payment Cryptography Data Plane API
 * (2022-02-03).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PaymentCryptographyDataClient,
  type DecryptDataRequest,
  type EncryptDataRequest,
  type GenerateCardValidationDataRequest,
  type GenerateMacRequest,
  type GeneratePinDataRequest,
  type JsonObject,
  type ReEncryptDataRequest,
  type TranslatePinDataRequest,
  type VerifyAuthRequestCryptogramRequest,
  type VerifyCardValidationDataRequest,
  type VerifyMacRequest,
  type VerifyPinDataRequest,
} from "./client";

const keyIdentifierSchema = z
  .string()
  .min(7)
  .max(322)
  .regex(
    /^arn:aws:payment-cryptography:[a-z]{2}-[a-z]{1,16}-[0-9]+:[0-9]{12}:(key\/[0-9a-zA-Z]{16,64}|alias\/[a-zA-Z0-9/_-]+)$|^alias\/[a-zA-Z0-9/_-]+$/
  )
  .describe("The keyARN or alias of the payment cryptography key.");

const hexSchema = (min: number, max: number) =>
  z
    .string()
    .min(min)
    .max(max)
    .regex(/^[0-9a-fA-F]+$/)
    .describe(`Hex encoded value between ${min} and ${max} characters.`);

const numberStringSchema = (min: number, max: number) =>
  z
    .string()
    .min(min)
    .max(max)
    .regex(/^[0-9]+$/)
    .describe(`Numeric string between ${min} and ${max} digits.`);

const panSchema = z
  .string()
  .min(12)
  .max(19)
  .regex(/^[0-9]+$/)
  .describe("The Primary Account Number (PAN) of the payment card.");

const pinBlockFormatSchema = z
  .enum(["ISO_FORMAT_0", "ISO_FORMAT_3"])
  .describe("ISO 9564 PIN block format.");

const encryptionModeSchema = z
  .enum(["ECB", "CBC", "CFB", "CFB1", "CFB8", "CFB64", "CFB128", "OFB"])
  .describe("Block cipher mode of operation.");

const dukptModeSchema = z.enum(["ECB", "CBC"]).describe("DUKPT block cipher mode.");

const paddingTypeSchema = z
  .enum(["PKCS1", "OAEP_SHA1", "OAEP_SHA256", "OAEP_SHA512"])
  .describe("Asymmetric padding scheme.");

const dukptDerivationTypeSchema = z
  .enum(["TDES_2KEY", "TDES_3KEY", "AES_128", "AES_192", "AES_256"])
  .describe("Key type derived using DUKPT.");

const dukptKeyVariantSchema = z
  .enum(["BIDIRECTIONAL", "REQUEST", "RESPONSE"])
  .describe("DUKPT key variant.");

const macAlgorithmSchema = z
  .enum([
    "ISO9797_ALGORITHM1",
    "ISO9797_ALGORITHM3",
    "CMAC",
    "HMAC_SHA224",
    "HMAC_SHA256",
    "HMAC_SHA384",
    "HMAC_SHA512",
  ])
  .describe("MAC algorithm selector.");

const dukptMacSchema = z
  .object({
    DukptDerivationType: dukptDerivationTypeSchema.optional(),
    DukptKeyVariant: dukptKeyVariantSchema,
    KeySerialNumber: hexSchema(10, 24),
  })
  .describe("Parameters required for DUKPT MAC generation and verification.");

const sessionKeyDerivationValueSchema = z
  .object({
    ApplicationCryptogram: hexSchema(16, 16).optional(),
    ApplicationTransactionCounter: hexSchema(2, 4).optional(),
  })
  .describe("Session key derivation value for EMV MAC.");

const emvMacSchema = z
  .object({
    MajorKeyDerivationMode: z.enum(["EMV_OPTION_A", "EMV_OPTION_B"]),
    PanSequenceNumber: hexSchema(2, 2),
    PrimaryAccountNumber: panSchema,
    SessionKeyDerivationMode: z.enum([
      "EMV_COMMON_SESSION_KEY",
      "EMV2000",
      "AMEX",
      "MASTERCARD_SESSION_KEY",
      "VISA",
    ]),
    SessionKeyDerivationValue: sessionKeyDerivationValueSchema,
  })
  .describe("Parameters that are required for EMV MAC generation and verification.");

const macAttributesSchema = z
  .object({
    Algorithm: macAlgorithmSchema.optional(),
    DukptCmac: dukptMacSchema.optional(),
    DukptIso9797Algorithm1: dukptMacSchema.optional(),
    DukptIso9797Algorithm3: dukptMacSchema.optional(),
    EmvMac: emvMacSchema.optional(),
  })
  .describe("Parameters that are required for DUKPT, HMAC or EMV MAC operations.");

const symmetricAttributesSchema = z
  .object({
    InitializationVector: hexSchema(16, 32).optional(),
    Mode: encryptionModeSchema,
    PaddingType: paddingTypeSchema.optional(),
  })
  .describe("Parameters required to encrypt plaintext data using symmetric keys.");

const dukptEncryptionAttributesSchema = z
  .object({
    DukptKeyDerivationType: dukptDerivationTypeSchema.optional(),
    DukptKeyVariant: dukptKeyVariantSchema.optional(),
    InitializationVector: hexSchema(16, 32).optional(),
    KeySerialNumber: hexSchema(10, 24),
    Mode: dukptModeSchema.optional(),
  })
  .describe("Parameters that are required to encrypt plaintext data using DUKPT.");

const encryptionDecryptionAttributesSchema = z
  .object({
    Asymmetric: z
      .object({ PaddingType: paddingTypeSchema.optional() })
      .describe("Parameters for encryption using asymmetric keys.")
      .optional(),
    Dukpt: dukptEncryptionAttributesSchema.optional(),
    Symmetric: symmetricAttributesSchema.optional(),
  })
  .describe("Parameters that are required to perform encryption and decryption operations.");

const reEncryptionAttributesSchema = z
  .object({
    Dukpt: dukptEncryptionAttributesSchema.optional(),
    Symmetric: symmetricAttributesSchema.optional(),
  })
  .describe("Parameters that are required to perform a re-encryption operation.");

const ibm3624CommonSchema = {
  DecimalizationTable: numberStringSchema(16, 16),
  PinValidationData: numberStringSchema(4, 16),
  PinValidationDataPadCharacter: z
    .string()
    .length(1)
    .regex(/^[0-9A-F]$/)
    .describe("The padding character for validation data."),
};

const pinGenerationAttributesSchema = z
  .object({
    Ibm3624NaturalPin: z
      .object(ibm3624CommonSchema)
      .describe("Parameters that are required to generate an IBM 3624 natural PIN.")
      .optional(),
    Ibm3624PinFromOffset: z
      .object({ ...ibm3624CommonSchema, PinOffset: numberStringSchema(4, 12) })
      .describe("Parameters that are required to generate an IBM 3624 PIN from an offset.")
      .optional(),
    Ibm3624PinOffset: z
      .object({
        ...ibm3624CommonSchema,
        EncryptedPinBlock: hexSchema(16, 32),
      })
      .describe("Parameters that are required to generate an IBM 3624 PIN offset.")
      .optional(),
    Ibm3624RandomPin: z
      .object(ibm3624CommonSchema)
      .describe("Parameters that are required to generate an IBM 3624 random PIN.")
      .optional(),
    VisaPin: z
      .object({ PinVerificationKeyIndex: z.number().int().min(0).max(9) })
      .describe("Parameters that are required to generate a Visa PIN.")
      .optional(),
    VisaPinVerificationValue: z
      .object({
        EncryptedPinBlock: hexSchema(16, 32),
        PinVerificationKeyIndex: z.number().int().min(0).max(9),
      })
      .describe("Parameters that are required to generate a Visa PVV.")
      .optional(),
  })
  .describe("Parameters that are required for PIN data generation.");

const pinVerificationAttributesSchema = z
  .object({
    Ibm3624Pin: z
      .object({ ...ibm3624CommonSchema, PinOffset: numberStringSchema(4, 12) })
      .describe("Parameters that are required to verify an IBM 3624 PIN.")
      .optional(),
    VisaPin: z
      .object({
        PinVerificationKeyIndex: z.number().int().min(0).max(9),
        VerificationValue: numberStringSchema(4, 12),
      })
      .describe("Parameters that are required to verify a Visa PIN.")
      .optional(),
  })
  .describe("Parameters that are required for PIN data verification.");

const cardGenerationAttributesSchema = z
  .object({
    AmexCardSecurityCodeVersion1: z.object({ CardExpiryDate: numberStringSchema(4, 4) }).optional(),
    AmexCardSecurityCodeVersion2: z
      .object({ CardExpiryDate: numberStringSchema(4, 4), ServiceCode: numberStringSchema(3, 3) })
      .optional(),
    CardHolderVerificationValue: z
      .object({
        ApplicationTransactionCounter: hexSchema(2, 4),
        PanSequenceNumber: hexSchema(2, 2),
        UnpredictableNumber: hexSchema(2, 8),
      })
      .optional(),
    CardVerificationValue1: z
      .object({ CardExpiryDate: numberStringSchema(4, 4), ServiceCode: numberStringSchema(3, 3) })
      .optional(),
    CardVerificationValue2: z.object({ CardExpiryDate: numberStringSchema(4, 4) }).optional(),
    DynamicCardVerificationCode: z
      .object({
        ApplicationTransactionCounter: hexSchema(2, 4),
        PanSequenceNumber: hexSchema(2, 2),
        TrackData: hexSchema(2, 160),
        UnpredictableNumber: hexSchema(2, 8),
      })
      .optional(),
    DynamicCardVerificationValue: z
      .object({
        ApplicationTransactionCounter: hexSchema(2, 4),
        CardExpiryDate: numberStringSchema(4, 4),
        PanSequenceNumber: hexSchema(2, 2),
        ServiceCode: numberStringSchema(3, 3),
      })
      .optional(),
  })
  .describe("Card data parameters for CVV/CVV2, dCVV/dCVV2 or CSC generation.");

const cardVerificationAttributesSchema = cardGenerationAttributesSchema.extend({
  DiscoverDynamicCardVerificationCode: z
    .object({
      ApplicationTransactionCounter: hexSchema(2, 4),
      CardExpiryDate: numberStringSchema(4, 4),
      UnpredictableNumber: hexSchema(2, 8),
    })
    .optional(),
});

const isoFormat034Schema = z.object({ PrimaryAccountNumber: panSchema });

const translationIsoFormatsSchema = z
  .object({
    IsoFormat0: isoFormat034Schema.optional(),
    IsoFormat1: z.object({}).describe("ISO 9564 format 1 needs no parameters.").optional(),
    IsoFormat3: isoFormat034Schema.optional(),
    IsoFormat4: isoFormat034Schema.optional(),
  })
  .describe("Parameters that are required for translation between ISO 9564 PIN formats.");

const dukptDerivationAttributesSchema = z
  .object({
    DukptKeyDerivationType: dukptDerivationTypeSchema.optional(),
    DukptKeyVariant: dukptKeyVariantSchema.optional(),
    KeySerialNumber: hexSchema(10, 24),
  })
  .describe("Parameters required for encryption or decryption of data using DUKPT.");

const sessionKeyDerivationSchema = z
  .object({
    Amex: z
      .object({ PanSequenceNumber: hexSchema(2, 2), PrimaryAccountNumber: panSchema })
      .optional(),
    Emv2000: z
      .object({
        ApplicationTransactionCounter: hexSchema(2, 4),
        PanSequenceNumber: hexSchema(2, 2),
        PrimaryAccountNumber: panSchema,
      })
      .optional(),
    EmvCommon: z
      .object({
        ApplicationTransactionCounter: hexSchema(2, 4),
        PanSequenceNumber: hexSchema(2, 2),
        PrimaryAccountNumber: panSchema,
      })
      .optional(),
    Mastercard: z
      .object({
        ApplicationTransactionCounter: hexSchema(2, 4),
        PanSequenceNumber: hexSchema(2, 2),
        PrimaryAccountNumber: panSchema,
        UnpredictableNumber: hexSchema(2, 8),
      })
      .optional(),
    Visa: z
      .object({ PanSequenceNumber: hexSchema(2, 2), PrimaryAccountNumber: panSchema })
      .optional(),
  })
  .describe("Parameters to derive a session key for ARQC verification.");

const cryptogramAuthResponseSchema = z
  .object({
    ArpcMethod1: z.object({ AuthResponseCode: hexSchema(4, 4) }).optional(),
    ArpcMethod2: z
      .object({ CardStatusUpdate: hexSchema(8, 8), ProprietaryAuthenticationData: hexSchema(1, 16).optional() })
      .optional(),
  })
  .describe("Parameters that are required for ARPC generation after ARQC verification.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PaymentCryptographyDataClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PaymentCryptographyDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: PaymentCryptographyDataClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: PaymentCryptographyDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PaymentCryptographyDataClient {
  if (sharedClient === null) {
    sharedClient = new PaymentCryptographyDataClient();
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
    handler: (input: unknown, client?: PaymentCryptographyDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DecryptData",
    description: "Decrypts ciphertext data to plaintext using a symmetric, asymmetric or DUKPT key.",
    method: "POST",
    path: "/keys/{KeyIdentifier}/decrypt",
    inputSchema: z.object({
      KeyIdentifier: keyIdentifierSchema,
      DecryptionAttributes: encryptionDecryptionAttributesSchema,
      CipherText: hexSchema(16, 4096),
    }),
    handler: (input, client) =>
      client.decryptData(input.KeyIdentifier, {
        CipherText: input.CipherText,
        DecryptionAttributes: input.DecryptionAttributes,
      } as DecryptDataRequest),
  }),
  defineTool({
    name: "EncryptData",
    description: "Encrypts plaintext data to ciphertext using a symmetric, asymmetric or DUKPT key.",
    method: "POST",
    path: "/keys/{KeyIdentifier}/encrypt",
    inputSchema: z.object({
      KeyIdentifier: keyIdentifierSchema,
      EncryptionAttributes: encryptionDecryptionAttributesSchema,
      PlainText: hexSchema(16, 4064),
    }),
    handler: (input, client) =>
      client.encryptData(input.KeyIdentifier, {
        EncryptionAttributes: input.EncryptionAttributes,
        PlainText: input.PlainText,
      } as EncryptDataRequest),
  }),
  defineTool({
    name: "GenerateCardValidationData",
    description: "Generates card validation data such as CVV, dCVV or CSC values.",
    method: "POST",
    path: "/cardvalidationdata/generate",
    inputSchema: z.object({
      GenerationAttributes: cardGenerationAttributesSchema,
      KeyIdentifier: keyIdentifierSchema,
      PrimaryAccountNumber: panSchema,
      ValidationDataLength: z.number().int().min(3).max(5).optional(),
    }),
    handler: (input, client) =>
      client.generateCardValidationData(input as GenerateCardValidationDataRequest),
  }),
  defineTool({
    name: "GenerateMac",
    description: "Generates a Message Authentication Code cryptogram for message data.",
    method: "POST",
    path: "/mac/generate",
    inputSchema: z.object({
      GenerationAttributes: macAttributesSchema,
      KeyIdentifier: keyIdentifierSchema,
      MacLength: z.number().int().min(4).max(16).optional(),
      MessageData: hexSchema(2, 4096),
    }),
    handler: (input, client) => client.generateMac(input as GenerateMacRequest),
  }),
  defineTool({
    name: "GeneratePinData",
    description: "Generates PIN related data such as PIN, PVV, PIN block and PIN offset.",
    method: "POST",
    path: "/pindata/generate",
    inputSchema: z.object({
      EncryptionKeyIdentifier: keyIdentifierSchema,
      GenerationAttributes: pinGenerationAttributesSchema,
      GenerationKeyIdentifier: keyIdentifierSchema,
      PinBlockFormat: pinBlockFormatSchema,
      PinDataLength: z.number().int().min(4).max(12).optional(),
      PrimaryAccountNumber: panSchema,
    }),
    handler: (input, client) => client.generatePinData(input as GeneratePinDataRequest),
  }),
  defineTool({
    name: "ReEncryptData",
    description: "Re-encrypts ciphertext data from an incoming key to an outgoing key.",
    method: "POST",
    path: "/keys/{IncomingKeyIdentifier}/reencrypt",
    inputSchema: z.object({
      IncomingKeyIdentifier: keyIdentifierSchema,
      CipherText: hexSchema(16, 4096),
      IncomingEncryptionAttributes: reEncryptionAttributesSchema,
      OutgoingEncryptionAttributes: reEncryptionAttributesSchema,
      OutgoingKeyIdentifier: keyIdentifierSchema,
    }),
    handler: (input, client) =>
      client.reEncryptData(input.IncomingKeyIdentifier, {
        CipherText: input.CipherText,
        IncomingEncryptionAttributes: input.IncomingEncryptionAttributes,
        OutgoingEncryptionAttributes: input.OutgoingEncryptionAttributes,
        OutgoingKeyIdentifier: input.OutgoingKeyIdentifier,
      } as ReEncryptDataRequest),
  }),
  defineTool({
    name: "TranslatePinData",
    description: "Translates an encrypted PIN block between ISO 9564 PIN block formats.",
    method: "POST",
    path: "/pindata/translate",
    inputSchema: z.object({
      EncryptedPinBlock: hexSchema(16, 32),
      IncomingDukptAttributes: dukptDerivationAttributesSchema.optional(),
      IncomingKeyIdentifier: keyIdentifierSchema,
      IncomingTranslationAttributes: translationIsoFormatsSchema,
      OutgoingDukptAttributes: dukptDerivationAttributesSchema.optional(),
      OutgoingKeyIdentifier: keyIdentifierSchema,
      OutgoingTranslationAttributes: translationIsoFormatsSchema,
    }),
    handler: (input, client) => client.translatePinData(input as TranslatePinDataRequest),
  }),
  defineTool({
    name: "VerifyAuthRequestCryptogram",
    description: "Verifies an Authorization Request Cryptogram (ARQC) for an EMV chip card.",
    method: "POST",
    path: "/cryptogram/verify",
    inputSchema: z.object({
      AuthRequestCryptogram: hexSchema(16, 16),
      AuthResponseAttributes: cryptogramAuthResponseSchema.optional(),
      KeyIdentifier: keyIdentifierSchema,
      MajorKeyDerivationMode: z.enum(["EMV_OPTION_A", "EMV_OPTION_B"]),
      SessionKeyDerivationAttributes: sessionKeyDerivationSchema,
      TransactionData: hexSchema(2, 1024),
    }),
    handler: (input, client) =>
      client.verifyAuthRequestCryptogram(input as VerifyAuthRequestCryptogramRequest),
  }),
  defineTool({
    name: "VerifyCardValidationData",
    description: "Verifies card validation data such as CVV, dCVV or CSC values.",
    method: "POST",
    path: "/cardvalidationdata/verify",
    inputSchema: z.object({
      KeyIdentifier: keyIdentifierSchema,
      PrimaryAccountNumber: panSchema,
      ValidationData: numberStringSchema(3, 5),
      VerificationAttributes: cardVerificationAttributesSchema,
    }),
    handler: (input, client) =>
      client.verifyCardValidationData(input as VerifyCardValidationDataRequest),
  }),
  defineTool({
    name: "VerifyMac",
    description: "Verifies a Message Authentication Code over message data.",
    method: "POST",
    path: "/mac/verify",
    inputSchema: z.object({
      KeyIdentifier: keyIdentifierSchema,
      Mac: hexSchema(4, 128),
      MacLength: z.number().int().min(4).max(16).optional(),
      MessageData: hexSchema(2, 4096),
      VerificationAttributes: macAttributesSchema,
    }),
    handler: (input, client) => client.verifyMac(input as VerifyMacRequest),
  }),
  defineTool({
    name: "VerifyPinData",
    description: "Verifies PIN related data such as PIN and PIN offset.",
    method: "POST",
    path: "/pindata/verify",
    inputSchema: z.object({
      DukptAttributes: z
        .object({
          DukptDerivationType: dukptDerivationTypeSchema,
          KeySerialNumber: hexSchema(10, 24),
        })
        .optional(),
      EncryptedPinBlock: hexSchema(16, 32),
      EncryptionKeyIdentifier: keyIdentifierSchema,
      PinBlockFormat: pinBlockFormatSchema,
      PinDataLength: z.number().int().min(4).max(12).optional(),
      PrimaryAccountNumber: panSchema,
      VerificationAttributes: pinVerificationAttributesSchema,
      VerificationKeyIdentifier: keyIdentifierSchema,
    }),
    handler: (input, client) => client.verifyPinData(input as VerifyPinDataRequest),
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
  client?: PaymentCryptographyDataClient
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
