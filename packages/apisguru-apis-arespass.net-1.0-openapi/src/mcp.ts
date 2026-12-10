import { z } from "zod";
import { ArespassClient, type About, type ClientOptions, type EcAnalysis } from "./client.js";

const OutputFormatSchema = z
  .enum(["json", "xml", "yaml"])
  .describe("Format of the returned document: json, xml or yaml. The API default is xml.");

export const AboutInput = z
  .object({
    outputFormat: OutputFormatSchema.optional(),
  })
  .strict();

export const EcInput = z
  .object({
    password: z
      .string()
      .min(4)
      .max(128)
      .describe("The password to be analyzed. Minimum length 4, maximum length 128 characters."),
    outputFormat: OutputFormatSchema.optional(),
    penalty: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe(
        "Penalty applied to each character that is part of a word, number sequence or alphabet sequence. Float in [0, 1]; 0 is a full penalty and 1 no penalty. Default 0.25."
      ),
    reqId: z
      .string()
      .regex(/^[a-z0-9]{8,16}$/i)
      .optional()
      .describe("Request identifier echoed in the response, 8 to 16 alphanumeric characters."),
  })
  .strict();

export type AboutInput = z.infer<typeof AboutInput>;
export type EcInput = z.infer<typeof EcInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export function createAboutTool(options: ClientOptions = {}): McpTool<AboutInput, About> {
  return {
    name: "get_about",
    description:
      "Metadata about the Arespass API: version number, release date and available languages. Not billed.",
    method: "GET",
    path: "/about",
    operationId: "getAbout",
    inputSchema: AboutInput,
    handler: async (input: AboutInput): Promise<About> => {
      const parsed = AboutInput.parse(input);
      const client = new ArespassClient(options);
      return client.getAbout({ outputFormat: parsed.outputFormat });
    },
  };
}

export function createEcTool(options: ClientOptions = {}): McpTool<EcInput, EcAnalysis> {
  return {
    name: "get_entropy_calculator",
    description:
      "Analyze a password and calculate its entropy in bits, including the per-character penalty breakdown, detected keyboard, ideal Shannon entropy and efficiency ratio. Billed.",
    method: "GET",
    path: "/ec",
    operationId: "getEntropyCalculator",
    inputSchema: EcInput,
    handler: async (input: EcInput): Promise<EcAnalysis> => {
      const parsed = EcInput.parse(input);
      const client = new ArespassClient(options);
      return client.getEntropyCalculator({
        password: parsed.password,
        outputFormat: parsed.outputFormat,
        penalty: parsed.penalty,
        reqId: parsed.reqId,
      });
    },
  };
}

export const MCP_TOOLS = [createAboutTool(), createEcTool()] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
