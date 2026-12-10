import { z } from "zod";
import {
  ApiError,
  MturkClient,
  OPERATION_IDS,
  type ClientOptions,
  type JsonObject,
  type MturkOperationId,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Mechanical Turk API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-mturk-requester-2017-01-17-openapi";
const SERVER_VERSION = "2017-01-17";
const TARGET_PREFIX = "MTurkRequesterServiceV20170117.";

const entityId = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Z0-9]+$/)
  .describe("Mechanical Turk entity ID (1-64 upper-case alphanumeric characters)");
const customerId = z
  .string()
  .min(1)
  .max(64)
  .regex(/^A[A-Z0-9]+$/)
  .describe("Worker ID (starts with A, 1-64 upper-case alphanumeric characters)");
const currencyAmount = z
  .string()
  .regex(/^[0-9]+(\.)?[0-9]{0,2}$/)
  .describe("US Dollar amount as a string, for example \"5\" or \"101.42\"");
const timestamp = z.string().datetime().describe("ISO-8601 date-time");
const nextToken = z.string().min(1).max(255).describe("Pagination token from a previous call");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return (1-100)");

const locale = z
  .object({
    Country: z.string().length(2).describe("ISO 3166 country code"),
    Subdivision: z.string().length(2).optional().describe("ISO 3166-2 subdivision code"),
  })
  .strict();

const qualificationRequirement = z
  .object({
    QualificationTypeId: z.string().min(1).describe("The ID of the Qualification type"),
    Comparator: z
      .enum([
        "LessThan",
        "LessThanOrEqualTo",
        "GreaterThan",
        "GreaterThanOrEqualTo",
        "EqualTo",
        "NotEqualTo",
        "Exists",
        "DoesNotExist",
        "In",
        "NotIn",
      ])
      .describe("How the Qualification value is compared"),
    IntegerValues: z.array(z.number().int()).max(15).optional(),
    LocaleValues: z.array(locale).max(30).optional(),
    RequiredToPreview: z.boolean().optional(),
    ActionsGuarded: z.enum(["Accept", "PreviewAndAccept", "DiscoverPreviewAndAccept"]).optional(),
  })
  .strict();

const parameterMapEntry = z
  .object({
    Key: z.string().min(1).describe("QuestionID from the HIT"),
    Values: z.array(z.string()).describe("Accepted answers for that question"),
  })
  .strict();

const policyParameter = z
  .object({
    Key: z.string().min(1).optional(),
    Values: z.array(z.string()).optional(),
    MapEntries: z.array(parameterMapEntry).optional(),
  })
  .strict();

const reviewPolicy = z
  .object({
    PolicyName: z
      .string()
      .min(1)
      .describe("SimplePlurality/2011-09-01 or ScoreMyKnownAnswers/2011-09-01"),
    Parameters: z.array(policyParameter).optional(),
  })
  .strict();

const hitLayoutParameter = z
  .object({ Name: z.string().min(1), Value: z.string() })
  .strict();

const eventType = z.enum([
  "AssignmentAccepted",
  "AssignmentAbandoned",
  "AssignmentReturned",
  "AssignmentSubmitted",
  "AssignmentRejected",
  "AssignmentApproved",
  "HITCreated",
  "HITExpired",
  "HITReviewable",
  "HITExtended",
  "HITDisposed",
  "Ping",
]);

const notificationSpecification = z
  .object({
    Destination: z.string().min(1).describe("Email address, SQS queue URL or SNS topic ARN"),
    Transport: z.enum(["Email", "SQS", "SNS"]),
    Version: z.string().min(1).describe("Notification API version, 2006-05-05"),
    EventTypes: z.array(eventType).min(1),
  })
  .strict();

const assignmentStatus = z.enum(["Submitted", "Approved", "Rejected"]);
const qualificationTypeStatus = z.enum(["Active", "Inactive"]);
const qualificationStatus = z.enum(["Granted", "Revoked"]);
const reviewableHITStatus = z.enum(["Reviewable", "Reviewing"]);
const reviewPolicyLevel = z.enum(["Assignment", "HIT"]);

const SCHEMAS = {
  AcceptQualificationRequest: z
    .object({
      QualificationRequestId: z.string().min(1).describe("The ID of the Qualification request"),
      IntegerValue: z.number().int().optional().describe("The value of the Qualification"),
    })
    .strict(),
  ApproveAssignment: z
    .object({
      AssignmentId: entityId.describe("The ID of the assignment"),
      RequesterFeedback: z.string().optional(),
      OverrideRejection: z.boolean().optional(),
    })
    .strict(),
  AssociateQualificationWithWorker: z
    .object({
      QualificationTypeId: entityId,
      WorkerId: customerId,
      IntegerValue: z.number().int().optional(),
      SendNotification: z.boolean().optional(),
    })
    .strict(),
  CreateAdditionalAssignmentsForHIT: z
    .object({
      HITId: entityId,
      NumberOfAdditionalAssignments: z.number().int().min(1),
      UniqueRequestToken: z.string().min(1).max(64).optional(),
    })
    .strict(),
  CreateHIT: z
    .object({
      LifetimeInSeconds: z.number().int().min(1).describe("Seconds until the HIT expires"),
      AssignmentDurationInSeconds: z.number().int().min(1),
      Reward: currencyAmount,
      Title: z.string().min(1).describe("Short descriptive HIT title"),
      Description: z.string().min(1).describe("Detailed HIT description"),
      MaxAssignments: z.number().int().min(1).optional(),
      AutoApprovalDelayInSeconds: z.number().int().min(0).optional(),
      Keywords: z.string().optional(),
      Question: z.string().optional(),
      RequesterAnnotation: z.string().optional(),
      QualificationRequirements: z.array(qualificationRequirement).max(10).optional(),
      UniqueRequestToken: z.string().min(1).max(64).optional(),
      AssignmentReviewPolicy: reviewPolicy.optional(),
      HITReviewPolicy: reviewPolicy.optional(),
      HITLayoutId: entityId.optional(),
      HITLayoutParameters: z.array(hitLayoutParameter).optional(),
    })
    .strict(),
  CreateHITType: z
    .object({
      AssignmentDurationInSeconds: z.number().int().min(1),
      Reward: currencyAmount,
      Title: z.string().min(1),
      Description: z.string().min(1),
      AutoApprovalDelayInSeconds: z.number().int().min(0).optional(),
      Keywords: z.string().optional(),
      QualificationRequirements: z.array(qualificationRequirement).max(10).optional(),
    })
    .strict(),
  CreateHITWithHITType: z
    .object({
      HITTypeId: entityId,
      LifetimeInSeconds: z.number().int().min(1),
      MaxAssignments: z.number().int().min(1).optional(),
      Question: z.string().optional(),
      RequesterAnnotation: z.string().optional(),
      UniqueRequestToken: z.string().min(1).max(64).optional(),
      AssignmentReviewPolicy: reviewPolicy.optional(),
      HITReviewPolicy: reviewPolicy.optional(),
      HITLayoutId: entityId.optional(),
      HITLayoutParameters: z.array(hitLayoutParameter).optional(),
    })
    .strict(),
  CreateQualificationType: z
    .object({
      Name: z.string().min(1).describe("Unique name of the Qualification type"),
      Description: z.string().min(1),
      QualificationTypeStatus: qualificationTypeStatus,
      Keywords: z.string().optional(),
      RetryDelayInSeconds: z.number().int().min(0).optional(),
      Test: z.string().optional(),
      AnswerKey: z.string().optional(),
      TestDurationInSeconds: z.number().int().min(0).optional(),
      AutoGranted: z.boolean().optional(),
      AutoGrantedValue: z.number().int().optional(),
    })
    .strict(),
  CreateWorkerBlock: z
    .object({
      WorkerId: customerId,
      Reason: z.string().min(1).describe("Why the Worker is blocked"),
    })
    .strict(),
  DeleteHIT: z.object({ HITId: entityId }).strict(),
  DeleteQualificationType: z.object({ QualificationTypeId: entityId }).strict(),
  DeleteWorkerBlock: z
    .object({ WorkerId: customerId, Reason: z.string().optional() })
    .strict(),
  DisassociateQualificationFromWorker: z
    .object({
      WorkerId: customerId,
      QualificationTypeId: entityId,
      Reason: z.string().optional(),
    })
    .strict(),
  GetAccountBalance: z.object({}).strict(),
  GetAssignment: z.object({ AssignmentId: entityId }).strict(),
  GetFileUploadURL: z
    .object({
      AssignmentId: entityId,
      QuestionIdentifier: z.string().min(1).describe("Identifier of the FileUploadAnswer question"),
    })
    .strict(),
  GetHIT: z.object({ HITId: entityId }).strict(),
  GetQualificationScore: z
    .object({ QualificationTypeId: entityId, WorkerId: customerId })
    .strict(),
  GetQualificationType: z.object({ QualificationTypeId: entityId }).strict(),
  ListAssignmentsForHIT: z
    .object({
      HITId: entityId,
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
      AssignmentStatuses: z.array(assignmentStatus).optional(),
    })
    .strict(),
  ListBonusPayments: z
    .object({
      HITId: entityId.optional(),
      AssignmentId: entityId.optional(),
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
    })
    .strict(),
  ListHITs: z.object({ NextToken: nextToken.optional(), MaxResults: maxResults.optional() }).strict(),
  ListHITsForQualificationType: z
    .object({
      QualificationTypeId: entityId,
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
    })
    .strict(),
  ListQualificationRequests: z
    .object({
      QualificationTypeId: entityId.optional(),
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
    })
    .strict(),
  ListQualificationTypes: z
    .object({
      MustBeRequestable: z.boolean().describe("Only return types a user can request"),
      Query: z.string().optional(),
      MustBeOwnedByCaller: z.boolean().optional(),
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
    })
    .strict(),
  ListReviewPolicyResultsForHIT: z
    .object({
      HITId: entityId,
      PolicyLevels: z.array(reviewPolicyLevel).optional(),
      RetrieveActions: z.boolean().optional(),
      RetrieveResults: z.boolean().optional(),
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
    })
    .strict(),
  ListReviewableHITs: z
    .object({
      HITTypeId: entityId.optional(),
      Status: reviewableHITStatus.optional(),
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
    })
    .strict(),
  ListWorkerBlocks: z
    .object({ NextToken: nextToken.optional(), MaxResults: maxResults.optional() })
    .strict(),
  ListWorkersWithQualificationType: z
    .object({
      QualificationTypeId: entityId,
      Status: qualificationStatus.optional(),
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
    })
    .strict(),
  NotifyWorkers: z
    .object({
      Subject: z.string().min(1).max(200).describe("Email subject line"),
      MessageText: z.string().min(1).max(4096).describe("Email body"),
      WorkerIds: z.array(customerId).min(1).max(100).describe("Workers to notify"),
    })
    .strict(),
  RejectAssignment: z
    .object({
      AssignmentId: entityId,
      RequesterFeedback: z.string().min(1).describe("Message shown to the Worker"),
    })
    .strict(),
  RejectQualificationRequest: z
    .object({
      QualificationRequestId: z.string().min(1),
      Reason: z.string().optional(),
    })
    .strict(),
  SendBonus: z
    .object({
      WorkerId: customerId,
      BonusAmount: currencyAmount,
      AssignmentId: entityId,
      Reason: z.string().min(1),
      UniqueRequestToken: z.string().min(1).max(64).optional(),
    })
    .strict(),
  SendTestEventNotification: z
    .object({ Notification: notificationSpecification, TestEventType: eventType })
    .strict(),
  UpdateExpirationForHIT: z
    .object({ HITId: entityId, ExpireAt: timestamp })
    .strict(),
  UpdateHITReviewStatus: z
    .object({ HITId: entityId, Revert: z.boolean().optional() })
    .strict(),
  UpdateHITTypeOfHIT: z.object({ HITId: entityId, HITTypeId: entityId }).strict(),
  UpdateNotificationSettings: z
    .object({
      HITTypeId: entityId,
      Notification: notificationSpecification.optional(),
      Active: z.boolean().optional(),
    })
    .strict(),
  UpdateQualificationType: z
    .object({
      QualificationTypeId: entityId,
      Description: z.string().optional(),
      QualificationTypeStatus: qualificationTypeStatus.optional(),
      Test: z.string().optional(),
      AnswerKey: z.string().optional(),
      TestDurationInSeconds: z.number().int().min(0).optional(),
      RetryDelayInSeconds: z.number().int().min(0).optional(),
      AutoGranted: z.boolean().optional(),
      AutoGrantedValue: z.number().int().optional(),
    })
    .strict(),
} satisfies Record<MturkOperationId, z.ZodTypeAny>;

const DESCRIPTIONS = {
  AcceptQualificationRequest: "Approves a Worker's request for a Qualification of a type you own.",
  ApproveAssignment: "Approves the results of a completed assignment and pays the Worker.",
  AssociateQualificationWithWorker: "Grants a Qualification of your type directly to a Worker.",
  CreateAdditionalAssignmentsForHIT: "Increases the maximum number of assignments of an existing HIT.",
  CreateHIT: "Creates a new HIT with inline HIT type properties such as title, reward and duration.",
  CreateHITType: "Creates a reusable HIT type defining the common properties of a group of HITs.",
  CreateHITWithHITType: "Creates a HIT from an existing HIT type ID, the recommended bulk workflow.",
  CreateQualificationType: "Creates a new Qualification type, optionally with a test and answer key.",
  CreateWorkerBlock: "Blocks a Worker from working on your HITs.",
  DeleteHIT: "Disposes of a reviewable HIT whose assignments are all approved or rejected.",
  DeleteQualificationType: "Deletes a Qualification type and any HIT types associated with it.",
  DeleteWorkerBlock: "Reinstates a previously blocked Worker.",
  DisassociateQualificationFromWorker: "Revokes a Qualification you previously granted to a Worker.",
  GetAccountBalance: "Retrieves the prepaid HITs balance or remaining AWS Billing usage.",
  GetAssignment: "Retrieves the details of a single assignment.",
  GetFileUploadURL: "Generates a temporary URL for a file a Worker uploaded as an answer.",
  GetHIT: "Retrieves the details of a single HIT.",
  GetQualificationScore: "Returns a Worker's value for one of your Qualification types.",
  GetQualificationType: "Retrieves a Qualification type by its ID.",
  ListAssignmentsForHIT: "Lists the assignments of a HIT, optionally filtered by status.",
  ListBonusPayments: "Lists the bonus payments you have paid for a HIT or an assignment.",
  ListHITs: "Lists all of your HITs, in any status except disposed ones.",
  ListHITsForQualificationType: "Lists the HITs that use a given Qualification type as a requirement.",
  ListQualificationRequests: "Polls the pending Qualification requests for a Qualification type.",
  ListQualificationTypes: "Lists Qualification types filtered by an optional search query.",
  ListReviewPolicyResultsForHIT: "Retrieves the computed results and actions of Review Policies for a HIT.",
  ListReviewableHITs: "Lists your Reviewable or Reviewing HITs.",
  ListWorkerBlocks: "Lists the Workers blocked from working on your HITs.",
  ListWorkersWithQualificationType: "Lists the Workers associated with a Qualification type.",
  NotifyWorkers: "Sends an email notification to up to 100 Workers.",
  RejectAssignment: "Rejects the results of a completed assignment with feedback.",
  RejectQualificationRequest: "Rejects a Worker's Qualification request with an optional reason.",
  SendBonus: "Pays a bonus from your account to a Worker for an assignment.",
  SendTestEventNotification: "Sends a test notification for a notification specification.",
  UpdateExpirationForHIT: "Updates the expiration time of a HIT, expiring it if set in the past.",
  UpdateHITReviewStatus: "Moves a HIT between the Reviewable and Reviewing states.",
  UpdateHITTypeOfHIT: "Changes the HIT type properties associated with a HIT.",
  UpdateNotificationSettings: "Creates, updates, enables or disables notifications for a HIT type.",
  UpdateQualificationType: "Modifies the attributes of an existing Qualification type you own.",
} satisfies Record<MturkOperationId, string>;

/** Convert an operation ID to a snake_case MCP tool name. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MturkClient): readonly McpTool[] {
  return OPERATION_IDS.map((operationId): McpTool => {
    const inputSchema = SCHEMAS[operationId];
    return {
      name: toolName(operationId),
      description: DESCRIPTIONS[operationId],
      method: "POST",
      path: `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(
            new Error(
              `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`
            )
          );
        }
        try {
          const result: JsonObject = await client.invoke(operationId, parsed.data);
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MturkClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MturkClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MturkClient());

export type { ClientOptions };
