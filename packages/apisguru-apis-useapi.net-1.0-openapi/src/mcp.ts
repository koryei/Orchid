import { z } from "zod";
import { UseApiClient, type ClientOptions } from "./client.js";

const buttonEnum = z.enum([
  "U1",
  "U2",
  "U3",
  "U4",
  "V1",
  "V2",
  "V3",
  "V4",
  "⬅️",
  "➡️",
  "⬆️",
  "⬇️",
  "🔄",
  "Vary (Strong)",
  "Vary (Subtle)",
  "Zoom Out 1.5x",
  "Zoom Out 2x",
  "Make Square",
  "Make Variations",
  "Remaster",
]);

const blendDimensionsEnum = z.enum(["Portrait", "Square", "Landscape"]);

const jobOptionsShape = {
  maxJobs: z
    .number()
    .int()
    .min(1)
    .max(15)
    .optional()
    .describe("Maximum concurrent jobs for the current Midjourney subscription."),
  replyRef: z.string().optional().describe("Reference id stored and returned with the job response."),
  replyUrl: z
    .string()
    .url()
    .optional()
    .describe("Callback URL invoked by the API once generation completes."),
};

export const GetJobInput = z
  .object({
    jobid: z
      .string()
      .min(1)
      .describe("jobid returned by jobs/imagine, jobs/button, jobs/blend or jobs/describe."),
  })
  .strict();

export const CancelJobInput = GetJobInput;

export const ImagineInput = z
  .object({
    channel: z.string().min(1).describe("Discord channel id."),
    discord: z.string().min(1).describe("Discord token."),
    prompt: z.string().min(1).max(1024).describe("Midjourney prompt."),
    server: z.string().min(1).describe("Discord server id."),
    ...jobOptionsShape,
  })
  .strict();

export const BlendInput = z
  .object({
    blendDimensions: blendDimensionsEnum.optional().describe("Blend output dimensions."),
    blendUrls: z
      .array(z.string().url())
      .min(2)
      .max(5)
      .describe("Between 2 and 5 valid URL image links to blend."),
    channel: z.string().min(1).describe("Discord channel id."),
    discord: z.string().min(1).describe("Discord token."),
    server: z.string().min(1).describe("Discord server id."),
    ...jobOptionsShape,
  })
  .strict();

export const DescribeInput = z
  .object({
    channel: z.string().min(1).describe("Discord channel id."),
    describeUrl: z.string().url().describe("Valid URL image link to describe."),
    discord: z.string().min(1).describe("Discord token."),
    server: z.string().min(1).describe("Discord server id."),
    ...jobOptionsShape,
  })
  .strict();

export const ButtonInput = z
  .object({
    button: buttonEnum.describe("Button from the buttons array of the job referenced via jobid."),
    discord: z
      .string()
      .min(1)
      .optional()
      .describe("Optional Discord token overriding the referenced job's token."),
    jobid: z.string().min(1).describe("jobid of a completed jobs/imagine or jobs/button job."),
    ...jobOptionsShape,
  })
  .strict();

export type GetJobToolInput = z.infer<typeof GetJobInput>;
export type ImagineToolInput = z.infer<typeof ImagineInput>;
export type BlendToolInput = z.infer<typeof BlendInput>;
export type DescribeToolInput = z.infer<typeof DescribeInput>;
export type ButtonToolInput = z.infer<typeof ButtonInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export interface McpToolOptions extends ClientOptions {
  client?: UseApiClient;
}

function resolveClient(options: McpToolOptions): UseApiClient {
  return options.client ?? new UseApiClient(options);
}

export function createGetAccountTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "get_account",
    description: "Retrieve account information for the useapi.net Midjourney API token.",
    method: "GET",
    path: "/account",
    operationId: "getAccount",
    inputSchema: z.object({}).strict(),
    handler: async (input: unknown) => {
      z.object({}).strict().parse(input ?? {});
      return resolveClient(options).getAccount();
    },
  };
}

export function createListJobsTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "list_jobs",
    description: "Get the list of currently executing Midjourney jobs.",
    method: "GET",
    path: "/jobs",
    operationId: "listJobs",
    inputSchema: z.object({}).strict(),
    handler: async (input: unknown) => {
      z.object({}).strict().parse(input ?? {});
      return resolveClient(options).listJobs();
    },
  };
}

export function createGetJobTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "get_job",
    description:
      "Retrieve status and results of a job created by jobs/imagine, jobs/button, jobs/blend or jobs/describe.",
    method: "GET",
    path: "/jobs/",
    operationId: "getJob",
    inputSchema: GetJobInput,
    handler: async (input: unknown) => {
      const parsed = GetJobInput.parse(input);
      return resolveClient(options).getJob(parsed.jobid);
    },
  };
}

export function createCancelJobTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "cancel_job",
    description:
      "Cancel execution of a job created by jobs/imagine, jobs/button, jobs/blend or jobs/describe.",
    method: "GET",
    path: "/jobs/cancel/",
    operationId: "cancelJob",
    inputSchema: CancelJobInput,
    handler: async (input: unknown) => {
      const parsed = CancelJobInput.parse(input);
      return resolveClient(options).cancelJob(parsed.jobid);
    },
  };
}

export function createImagineTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "imagine",
    description: "Submit the Midjourney /imagine command and return the started job.",
    method: "POST",
    path: "/jobs/imagine",
    operationId: "submitImagine",
    inputSchema: ImagineInput,
    handler: async (input: unknown) => {
      const parsed = ImagineInput.parse(input);
      return resolveClient(options).submitImagine(parsed);
    },
  };
}

export function createBlendTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "blend",
    description: "Submit the Midjourney /blend command for 2 to 5 image URLs.",
    method: "POST",
    path: "/jobs/blend",
    operationId: "submitBlend",
    inputSchema: BlendInput,
    handler: async (input: unknown) => {
      const parsed = BlendInput.parse(input);
      return resolveClient(options).submitBlend(parsed);
    },
  };
}

export function createDescribeTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "describe",
    description: "Submit the Midjourney /describe command for an image URL.",
    method: "POST",
    path: "/jobs/describe",
    operationId: "submitDescribe",
    inputSchema: DescribeInput,
    handler: async (input: unknown) => {
      const parsed = DescribeInput.parse(input);
      return resolveClient(options).submitDescribe(parsed);
    },
  };
}

export function createButtonTool(options: McpToolOptions = {}): McpTool {
  return {
    name: "button",
    description: "Press a Midjourney button (upscale, variation, zoom, remaster) on a completed job.",
    method: "POST",
    path: "/jobs/button",
    operationId: "submitButton",
    inputSchema: ButtonInput,
    handler: async (input: unknown) => {
      const parsed = ButtonInput.parse(input);
      return resolveClient(options).submitButton(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  createGetAccountTool(),
  createListJobsTool(),
  createGetJobTool(),
  createCancelJobTool(),
  createImagineTool(),
  createBlendTool(),
  createDescribeTool(),
  createButtonTool(),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
