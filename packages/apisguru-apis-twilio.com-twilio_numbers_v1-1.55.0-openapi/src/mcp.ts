import { z } from "zod";
import {
  NumbersClient,
  type BulkEligibility,
  type ClientOptions,
  type PortingBulkPortability,
  type PortingPortInFetch,
  type PortingPortability,
} from "./client.js";

export const RequestIdInput = z
  .object({
    requestId: z
      .string()
      .regex(/^EC[0-9a-fA-F]{32}$/)
      .describe("The SID of the bulk eligibility check that you want to know about."),
  })
  .strict();

export const PortInRequestSidInput = z
  .object({
    portInRequestSid: z
      .string()
      .regex(/^KW[0-9a-fA-F]{32}$/)
      .describe(
        "The SID of the Port In request. This is a unique identifier of the port in request."
      ),
  })
  .strict();

export const CreatePortingBulkPortabilityInput = z
  .object({
    phoneNumbers: z
      .array(z.string().min(1))
      .min(1)
      .describe(
        "The phone numbers which portability is to be checked. Phone numbers are in E.164 format (e.g. +16175551212)."
      ),
  })
  .strict();

export const FetchPortingPortabilityInput = z
  .object({
    phoneNumber: z
      .string()
      .min(1)
      .describe("The phone number which portability is to be checked, in E.164 format."),
    targetAccountSid: z
      .string()
      .regex(/^AC[0-9a-fA-F]{32}$/)
      .optional()
      .describe("The SID of the account where the phone number(s) will be ported."),
  })
  .strict();

export const FetchPortingBulkPortabilityInput = z
  .object({
    sid: z
      .string()
      .regex(/^KZ[0-9a-fA-F]{32}$/)
      .describe("A 34 character string that uniquely identifies the Portability check."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface McpToolRecord {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: { safeParse: (input: unknown) => { success: boolean } };
  readonly handler: (input: unknown) => Promise<unknown>;
}

function toRecord<TInput, TOutput>(tool: McpTool<TInput, TOutput>): McpToolRecord {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: async (input: unknown): Promise<unknown> =>
      tool.handler(tool.inputSchema.parse(input)),
  };
}

export function createFetchBulkEligibilityTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof RequestIdInput>, BulkEligibility> {
  return {
    name: "fetch_bulk_eligibility",
    description:
      "Fetch an eligibility bulk check that you requested to host in Twilio, including the status and per-number results.",
    method: "GET",
    path: "/v1/HostedNumber/Eligibility/Bulk/{RequestId}",
    operationId: "FetchBulkEligibility",
    inputSchema: RequestIdInput,
    handler: async (input): Promise<BulkEligibility> => {
      const parsed = RequestIdInput.parse(input);
      return new NumbersClient(options).fetchBulkEligibility(parsed.requestId);
    },
  };
}

export function createFetchPortingPortInFetchTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof PortInRequestSidInput>, PortingPortInFetch> {
  return {
    name: "fetch_porting_port_in",
    description:
      "Fetch a port in request by SID, returning the target account, documents, phone numbers and requested port date.",
    method: "GET",
    path: "/v1/Porting/PortIn/{PortInRequestSid}",
    operationId: "FetchPortingPortInFetch",
    inputSchema: PortInRequestSidInput,
    handler: async (input): Promise<PortingPortInFetch> => {
      const parsed = PortInRequestSidInput.parse(input);
      return new NumbersClient(options).fetchPortingPortInFetch(parsed.portInRequestSid);
    },
  };
}

export function createCreatePortingBulkPortabilityTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreatePortingBulkPortabilityInput>, PortingBulkPortability> {
  return {
    name: "create_porting_bulk_portability",
    description:
      "Check asynchronously whether a list of phone numbers can be ported to Twilio, returning the Portability check SID and status.",
    method: "POST",
    path: "/v1/Porting/Portability",
    operationId: "CreatePortingBulkPortability",
    inputSchema: CreatePortingBulkPortabilityInput,
    handler: async (input): Promise<PortingBulkPortability> => {
      const parsed = CreatePortingBulkPortabilityInput.parse(input);
      return new NumbersClient(options).createPortingBulkPortability(parsed.phoneNumbers);
    },
  };
}

export function createFetchPortingPortabilityTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof FetchPortingPortabilityInput>, PortingPortability> {
  return {
    name: "fetch_porting_portability",
    description:
      "Check whether a single phone number can be ported to Twilio, optionally targeting a destination account SID.",
    method: "GET",
    path: "/v1/Porting/Portability/PhoneNumber/{PhoneNumber}",
    operationId: "FetchPortingPortability",
    inputSchema: FetchPortingPortabilityInput,
    handler: async (input): Promise<PortingPortability> => {
      const parsed = FetchPortingPortabilityInput.parse(input);
      return new NumbersClient(options).fetchPortingPortability(
        parsed.phoneNumber,
        parsed.targetAccountSid
      );
    },
  };
}

export function createFetchPortingBulkPortabilityTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof FetchPortingBulkPortabilityInput>, PortingBulkPortability> {
  return {
    name: "fetch_porting_bulk_portability",
    description:
      "Fetch a previous portability check and return the current status plus the result for each requested number.",
    method: "GET",
    path: "/v1/Porting/Portability/{Sid}",
    operationId: "FetchPortingBulkPortability",
    inputSchema: FetchPortingBulkPortabilityInput,
    handler: async (input): Promise<PortingBulkPortability> => {
      const parsed = FetchPortingBulkPortabilityInput.parse(input);
      return new NumbersClient(options).fetchPortingBulkPortability(parsed.sid);
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): readonly McpToolRecord[] {
  return [
    toRecord(createFetchBulkEligibilityTool(options)),
    toRecord(createFetchPortingPortInFetchTool(options)),
    toRecord(createCreatePortingBulkPortabilityTool(options)),
    toRecord(createFetchPortingPortabilityTool(options)),
    toRecord(createFetchPortingBulkPortabilityTool(options)),
  ];
}

export const MCP_TOOLS: readonly McpToolRecord[] = createMcpTools();

export function findTool(name: string): McpToolRecord | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
