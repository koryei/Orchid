import { z } from "zod";
import {
  IpQualityScoreClient,
  type ClientOptions,
  type EmailValidationResult,
  type PhoneValidationResult,
  type UrlScanResult,
} from "./client.js";

export const EmailValidationInput = z
  .object({
    apiKey: z.string().min(1).describe("IPQualityScore API key used to authorize the request."),
    email: z.string().min(1).describe("Email address to validate, for example example@example.com."),
  })
  .strict();

export const PhoneValidationInput = z
  .object({
    apiKey: z.string().min(1).describe("IPQualityScore API key used to authorize the request."),
    phone: z.string().min(1).describe("Phone number to validate in national or E.164 format."),
    country: z.string().min(1).optional().describe("Two letter country code used to parse the phone number."),
  })
  .strict();

export const UrlScanInput = z
  .object({
    apiKey: z.string().min(1).describe("IPQualityScore API key used to authorize the request."),
    url: z.string().min(1).describe("URL to scan for malware, phishing, spam and parking signals."),
  })
  .strict();

export type EmailValidationInput = z.infer<typeof EmailValidationInput>;
export type PhoneValidationInput = z.infer<typeof PhoneValidationInput>;
export type UrlScanInput = z.infer<typeof UrlScanInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createEmailValidationTool(
  options: ClientOptions = {}
): McpTool<EmailValidationInput, EmailValidationResult> {
  return {
    name: "email_validation",
    description:
      "Validate an email address and return deliverability, disposable/role signals, DNS validity, fraud score and abuse history.",
    method: "GET",
    path: "/json/email/{YOUR_API_KEY_HERE}/{USER_EMAIL_HERE}",
    operationId: "emailValidation",
    inputSchema: EmailValidationInput,
    handler: async (input: EmailValidationInput): Promise<EmailValidationResult> => {
      const parsed = EmailValidationInput.parse(input);
      return new IpQualityScoreClient(options).emailValidation(parsed);
    },
  };
}

export function createPhoneValidationTool(
  options: ClientOptions = {}
): McpTool<PhoneValidationInput, PhoneValidationResult> {
  return {
    name: "phone_validation",
    description:
      "Validate a phone number and return carrier, line type, VoIP status, risk score, recent abuse and location details.",
    method: "GET",
    path: "/json/phone/{YOUR_API_KEY_HERE}/{USER_PHONE_HERE}",
    operationId: "phoneValidation",
    inputSchema: PhoneValidationInput,
    handler: async (input: PhoneValidationInput): Promise<PhoneValidationResult> => {
      const parsed = PhoneValidationInput.parse(input);
      return new IpQualityScoreClient(options).phoneValidation(parsed);
    },
  };
}

export function createMaliciousUrlScannerTool(
  options: ClientOptions = {}
): McpTool<UrlScanInput, UrlScanResult> {
  return {
    name: "malicious_url_scanner",
    description:
      "Scan a URL for malware, phishing, spam, parking and adult content, returning a risk score plus domain reputation data.",
    method: "GET",
    path: "/json/url/{YOUR_API_KEY_HERE}/{URL_HERE}",
    operationId: "maliciousUrlScanner",
    inputSchema: UrlScanInput,
    handler: async (input: UrlScanInput): Promise<UrlScanResult> => {
      const parsed = UrlScanInput.parse(input);
      return new IpQualityScoreClient(options).maliciousUrlScanner(parsed);
    },
  };
}

export type AnyMcpTool = McpTool<unknown, unknown>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createEmailValidationTool() as AnyMcpTool,
  createPhoneValidationTool() as AnyMcpTool,
  createMaliciousUrlScannerTool() as AnyMcpTool,
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
