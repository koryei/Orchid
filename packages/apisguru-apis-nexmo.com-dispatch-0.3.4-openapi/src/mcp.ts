import { z } from "zod";
import {
  DispatchClient,
  type ClientOptions,
  type CreateWorkflowRequest,
  type WorkflowResponse,
} from "./client.js";

const FromSchema = z
  .object({
    type: z.enum(["sms", "viber_service_msg", "messenger", "whatsapp"]).describe("Channel sending the message."),
    id: z.string().min(1).max(50).optional().describe("Platform specific sender identifier."),
    number: z.string().min(1).max(50).optional().describe("E.164 sender number for SMS, MMS or WhatsApp."),
  })
  .strict();

const ToSchema = z
  .object({
    type: z.enum(["sms", "viber_service_msg", "messenger", "whatsapp"]).describe("Channel receiving the message."),
    id: z.string().min(1).max(50).optional().describe("Platform specific recipient identifier."),
    number: z.string().min(1).max(50).optional().describe("E.164 recipient number without a leading plus."),
  })
  .strict();

const MessageContentSchema = z
  .object({
    type: z
      .enum(["text", "image", "audio", "video", "file", "template", "custom"])
      .describe("Content kind carried by the message."),
    text: z.string().min(1).max(4096).optional().describe("Text body of the message."),
    image: z.object({ url: z.string().min(1).max(2000).optional(), caption: z.string().min(1).max(3000).optional() }).strict().optional(),
    audio: z.object({ url: z.string().min(1).max(2000).optional() }).strict().optional(),
    video: z.object({ url: z.string().min(1).max(2000).optional() }).strict().optional(),
    file: z.object({ url: z.string().min(1).max(2000).optional(), caption: z.string().min(1).max(3000).optional() }).strict().optional(),
    template: z
      .object({
        name: z.string().optional(),
        parameters: z.array(z.object({ default: z.string().optional() }).strict()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const MessageSchema = z
  .object({
    content: MessageContentSchema,
    messenger: z
      .object({
        category: z.enum(["response", "update", "message_tag"]).optional(),
        tag: z.string().optional(),
      })
      .strict()
      .optional(),
    viber_service_msg: z
      .object({
        category: z.enum(["transaction", "promotion"]).optional(),
        ttl: z.number().int().min(30).max(86400).optional(),
      })
      .strict()
      .optional(),
    whatsapp: z
      .object({
        locale: z.string().optional(),
        policy: z.enum(["fallback", "deterministic"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const FailoverSchema = z
  .object({
    condition_status: z.enum(["delivered", "read"]).optional().describe("Status to reach before the expiry time."),
    expiry_time: z.number().int().min(15).max(86400).optional().describe("Failover window in seconds."),
  })
  .strict();

const WorkflowStepSchema = z
  .object({
    to: ToSchema,
    from: FromSchema,
    message: MessageSchema,
    failover: FailoverSchema.optional().describe("Required on every step except the final message."),
  })
  .strict();

export const CreateWorkflowInput = z
  .object({
    template: z.enum(["failover"]).optional().describe("Workflow template executed by the Dispatch API."),
    workflow: z
      .array(WorkflowStepSchema)
      .min(1)
      .optional()
      .describe("Ordered failover steps, the last step has no failover attribute."),
  })
  .strict();

export type CreateWorkflowInput = z.infer<typeof CreateWorkflowInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<WorkflowResponse>;
}

export function createWorkflowTool(options: ClientOptions = {}): McpTool<CreateWorkflowInput> {
  return {
    name: "create_workflow",
    description:
      "Create a Dispatch workflow that sends a failover sequence of messages across SMS, WhatsApp, Messenger or Viber.",
    method: "POST",
    path: "/",
    operationId: "createWorkflow",
    inputSchema: CreateWorkflowInput,
    handler: async (input: CreateWorkflowInput): Promise<WorkflowResponse> => {
      const parsed = CreateWorkflowInput.parse(input);
      const body: CreateWorkflowRequest = { template: parsed.template, workflow: parsed.workflow };
      const client = new DispatchClient(options);
      return client.createWorkflow({ body });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CreateWorkflowInput>[] = [createWorkflowTool()];

export function findTool(name: string): McpTool<CreateWorkflowInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
