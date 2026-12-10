import { z } from "zod";
import { EmailInfoClient, type ClientOptions, type EmailInformation } from "./client.js";

export const GetEmailInfoInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    email: z.string().min(1).describe("Email address to retrieve validation information for."),
  })
  .strict();

export type GetEmailInfoInput = z.infer<typeof GetEmailInfoInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<EmailInformation>;
}

export function createGetEmailInfoTool(options: ClientOptions = {}): McpTool<GetEmailInfoInput> {
  return {
    name: "get_email_info",
    description:
      "Validate an email address and return deliverability signals plus demographics: disposable, generic, educational, government, organizational and vulgar classification, with geolocation.",
    method: "GET",
    path: "/getemailinfo",
    operationId: "getemailinfo",
    inputSchema: GetEmailInfoInput,
    handler: async (input: GetEmailInfoInput): Promise<EmailInformation> => {
      const parsed = GetEmailInfoInput.parse(input);
      const client = new EmailInfoClient(options);
      return client.getEmailInfo(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetEmailInfoInput>[] = [createGetEmailInfoTool()];

export function findTool(name: string): McpTool<GetEmailInfoInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
