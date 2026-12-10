/**
 * Semantic MCP server for AWS Systems Manager Incident Manager Contacts
 * (API version 2021-05-03).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { SsmContactsClient, TARGET_PATH, type JsonObject } from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:(aws|aws-cn|aws-us-gov):ssm-contacts:[\-\w+=\/,.@]*:[0-9]+:([\w+=\/,.@:-]+)*$/)
  .describe(
    "An Amazon Resource Name (ARN) such as arn:aws:ssm-contacts:us-east-1:111122223333:contact/example."
  );

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("The Amazon Resource Name (ARN) of the contact, escalation plan or rotation.");

const uuidSchema = z
  .string()
  .min(36)
  .max(39)
  .regex(/^([a-fA-Z0-9]{8,11}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12})$/)
  .describe("A UUID identifying a rotation override.");

const dateTimeSchema = z
  .string()
  .describe("An ISO 8601 timestamp, for example 2024-01-31T12:00:00Z.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .regex(/^[\\/a-zA-Z0-9_+=\-]*$/)
  .describe("The pagination token returned by a previous list call.")
  .optional();

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(1024)
  .describe("The maximum number of items to return for this call.")
  .optional();

const idempotencyTokenSchema = z
  .string()
  .max(2048)
  .regex(/^[\\/a-zA-Z0-9_+=\-]*$/)
  .describe("A token ensuring the operation is called only once with the specified details.")
  .optional();

const contactAliasSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-z0-9_-]*$/)
  .describe("The short, unique, identifiable alias of a contact or escalation plan.");

const contactNameSchema = z
  .string()
  .max(255)
  .regex(/^[\p{L}\p{Z}\p{N}_.-]*$/u)
  .describe("The full display name of a contact or escalation plan.")
  .optional();

const channelNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[\p{L}\p{Z}\p{N}_.-]*$/u)
  .describe("The name of a contact channel.");

const channelTypeSchema = z
  .enum(["SMS", "VOICE", "EMAIL"])
  .describe("The type of the contact channel.");

const contactTypeSchema = z
  .enum(["PERSONAL", "ESCALATION", "ONCALL_SCHEDULE"])
  .describe("The type of contact: a personal contact, an escalation plan or an on-call schedule.");

const simpleAddressSchema = z
  .string()
  .min(1)
  .max(320)
  .describe(
    "The channel address: '+country code and phone number' for SMS/VOICE, or a standard email address for EMAIL."
  );

const addressSchema = z
  .object({ SimpleAddress: simpleAddressSchema.optional() })
  .describe("The details Incident Manager uses when trying to engage the contact channel.");

const tagSchema = z
  .object({
    Key: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[\\/a-zA-Z0-9_+=\-]*$/)
      .describe("Name of the tag key.")
      .optional(),
    Value: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[\p{L}\p{Z}\p{N}_.:/=+\-@]*$/u)
      .describe("Value of the tag.")
      .optional(),
  })
  .describe("A container of a key-value tag pair.");

const tagsSchema = z.array(tagSchema).min(0).max(50).describe("Up to 50 resource tags.");

const tagKeyListSchema = z
  .array(
    z
      .string()
      .min(1)
      .max(128)
      .regex(/^[\\/a-zA-Z0-9_+=\-]*$/)
  )
  .min(0)
  .max(50)
  .describe("The tag keys to remove from the resource.");

const handOffTimeSchema = z
  .object({
    HourOfDay: z.number().int().min(0).max(23).describe("The hour of the day, 0-23."),
    MinuteOfHour: z.number().int().min(0).max(59).describe("The minute of the hour, 0-59."),
  })
  .describe("Details about when an on-call rotation shift begins or ends.");

const dayOfWeekSchema = z
  .enum(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"])
  .describe("A day of the week.");

const weeklySettingSchema = z
  .object({ DayOfWeek: dayOfWeekSchema, HandOffTime: handOffTimeSchema })
  .describe("Information about rotations that recur weekly.");

const monthlySettingSchema = z
  .object({
    DayOfMonth: z.number().int().min(1).max(31).describe("The day of the month, 1-31."),
    HandOffTime: handOffTimeSchema,
  })
  .describe("Information about on-call rotations that recur monthly.");

const coverageTimeSchema = z
  .object({
    Start: handOffTimeSchema.describe("When the on-call rotation shift begins.").optional(),
    End: handOffTimeSchema.describe("When the on-call rotation shift ends.").optional(),
  })
  .describe("Information about when an on-call shift begins and ends.");

const recurrenceSchema = z
  .object({
    MonthlySettings: z
      .array(monthlySettingSchema)
      .describe("Information about on-call rotations that recur monthly.")
      .optional(),
    WeeklySettings: z
      .array(weeklySettingSchema)
      .describe("Information about on-call rotations that recur weekly.")
      .optional(),
    DailySettings: z
      .array(handOffTimeSchema)
      .describe("Information about on-call rotations that recur daily.")
      .optional(),
    NumberOfOnCalls: z
      .number()
      .int()
      .min(1)
      .describe("How many contacts are on call concurrently during a shift."),
    ShiftCoverages: z
      .record(z.array(coverageTimeSchema))
      .describe("The days of the week included in on-call rotation coverage.")
      .optional(),
    RecurrenceMultiplier: z
      .number()
      .int()
      .min(1)
      .max(100)
      .describe("The number of days, weeks or months a single rotation lasts."),
  })
  .describe("Information about when an on-call rotation is in effect and how long it lasts.");

const planSchema = z
  .object({
    Stages: z
      .array(
        z
          .object({
            DurationInMinutes: z
              .number()
              .int()
              .min(0)
              .max(30)
              .describe("The time to wait until beginning the next stage."),
            Targets: z
              .array(
                z
                  .object({
                    ChannelTargetInfo: z
                      .object({
                        ContactChannelId: arnSchema,
                        RetryIntervalInMinutes: z
                          .number()
                          .int()
                          .min(0)
                          .max(60)
                          .describe("Minutes to wait before retrying the engagement.")
                          .optional(),
                      })
                      .describe("Information about the contact channel being engaged.")
                      .optional(),
                    ContactTargetInfo: z
                      .object({
                        ContactId: arnSchema.optional(),
                        IsEssential: z
                          .boolean()
                          .describe(
                            "Whether the contact's acknowledgement stops the progress of stages."
                          ),
                      })
                      .describe("Information about the contact being engaged.")
                      .optional(),
                  })
                  .describe("The contact or contact channel that is being engaged.")
              )
              .describe("The contacts or contact methods engaged by this stage."),
          })
          .describe("A stage of an escalation plan or engagement plan.")
      )
      .describe("A list of stages used to engage contacts and contact methods.")
      .optional(),
    RotationIds: z
      .array(arnSchema)
      .max(25)
      .describe("The ARNs of the on-call rotations associated with the plan.")
      .optional(),
  })
  .describe("Information about the stages and rotation teams of a plan.");

const timeRangeSchema = z
  .object({
    StartTime: dateTimeSchema.describe("The start of the time range.").optional(),
    EndTime: dateTimeSchema.describe("The end of the time range.").optional(),
  })
  .describe("A range between two set times.");

const previewOverrideSchema = z
  .object({
    NewMembers: z
      .array(
        z
          .string()
          .min(1)
          .max(512)
          .regex(/.*\S.*/)
      )
      .min(0)
      .max(30)
      .describe("Contacts to add to an on-call rotation override.")
      .optional(),
    StartTime: dateTimeSchema.describe("When the rotation override would begin.").optional(),
    EndTime: dateTimeSchema.describe("When the rotation override would end.").optional(),
  })
  .describe("Information about contacts and times that an on-call override replaces.");

const memberSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/.*\S.*/)
  .describe("A contact ARN participating in a previewed rotation.");

const emptyInputSchema = z.object({}).describe("This operation takes no parameters.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsmContactsClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: SsmContactsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsmContactsClient {
  if (sharedClient === null) {
    sharedClient = new SsmContactsClient();
  }
  return sharedClient;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `${TARGET_PATH}${spec.name}`,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SsmContactsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(spec.name, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcceptPage",
    description:
      "Used to acknowledge an engagement to a contact channel during an incident.",
    inputSchema: z.object({
      PageId: arnSchema.describe("The ARN of the engagement to a contact channel."),
      ContactChannelId: arnSchema.describe("The ARN of the contact channel.").optional(),
      AcceptType: z
        .enum(["DELIVERED", "READ"])
        .describe("Indicates if the page was DELIVERED or READ."),
      Note: z.string().min(1).max(2048).describe("Information provided when acknowledging.").optional(),
      AcceptCode: z
        .string()
        .min(6)
        .max(10)
        .regex(/^[0-9]*$/)
        .describe("A 6-digit code used to acknowledge the page."),
      AcceptCodeValidation: z
        .enum(["IGNORE", "ENFORCE"])
        .describe("Whether Incident Manager enforces or ignores AcceptCode validation.")
        .optional(),
    }),
  }),
  defineTool({
    name: "ActivateContactChannel",
    description:
      "Activates a contact's contact channel so Incident Manager can engage the contact.",
    inputSchema: z.object({
      ContactChannelId: arnSchema.describe("The ARN of the contact channel."),
      ActivationCode: z
        .string()
        .min(6)
        .max(10)
        .regex(/^[0-9]*$/)
        .describe("The code sent to the contact channel when it was created."),
    }),
  }),
  defineTool({
    name: "CreateContact",
    description:
      "Creates a contact, or an escalation plan that Incident Manager uses to engage contacts in phases.",
    inputSchema: z.object({
      Alias: contactAliasSchema,
      DisplayName: contactNameSchema,
      Type: contactTypeSchema.describe(
        "Use ESCALATION to create an escalation plan, PERSONAL to create a contact."
      ),
      Plan: planSchema,
      Tags: tagsSchema.describe("Tags added to the target resource.").optional(),
      IdempotencyToken: idempotencyTokenSchema,
    }),
  }),
  defineTool({
    name: "CreateContactChannel",
    description: "Creates a contact channel, the method Incident Manager uses to engage a contact.",
    inputSchema: z.object({
      ContactId: arnSchema.describe("The ARN of the contact to add the channel to."),
      Name: channelNameSchema,
      Type: channelTypeSchema,
      DeliveryAddress: addressSchema,
      DeferActivation: z
        .boolean()
        .describe("Defer activation so the channel can be activated later.")
        .optional(),
      IdempotencyToken: idempotencyTokenSchema,
    }),
  }),
  defineTool({
    name: "CreateRotation",
    description:
      "Creates a rotation in an on-call schedule, listing contacts in their shift order.",
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9_\-\s.]*$/)
        .describe("The name of the rotation."),
      ContactIds: z
        .array(arnSchema)
        .min(1)
        .max(30)
        .describe("The ARNs of the contacts to add to the rotation, in shift order."),
      StartTime: dateTimeSchema.describe("When the rotation goes into effect.").optional(),
      TimeZoneId: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[:a-zA-Z0-9_\-\s.\\/]*$/)
        .describe("The IANA time zone the rotation's activity is based on."),
      Recurrence: recurrenceSchema,
      Tags: tagsSchema.describe("Metadata to assign to the rotation.").optional(),
      IdempotencyToken: idempotencyTokenSchema,
    }),
  }),
  defineTool({
    name: "CreateRotationOverride",
    description: "Creates an override for a rotation in an on-call schedule.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the rotation to override."),
      NewContactIds: z
        .array(arnSchema)
        .min(0)
        .max(30)
        .describe("The ARNs of the contacts that replace the current on-call rotation."),
      StartTime: dateTimeSchema.describe("When the override goes into effect."),
      EndTime: dateTimeSchema.describe("When the override ends."),
      IdempotencyToken: idempotencyTokenSchema,
    }),
  }),
  defineTool({
    name: "DeactivateContactChannel",
    description:
      "Deactivates a contact channel so the contact no longer receives engagements on it.",
    inputSchema: z.object({
      ContactChannelId: arnSchema.describe("The ARN of the contact channel to deactivate."),
    }),
  }),
  defineTool({
    name: "DeleteContact",
    description:
      "Deletes a contact, removing it from all escalation plans and related response plans.",
    inputSchema: z.object({
      ContactId: arnSchema.describe("The ARN of the contact to delete."),
    }),
  }),
  defineTool({
    name: "DeleteContactChannel",
    description: "Deletes a contact channel from a contact's engagement plan.",
    inputSchema: z.object({
      ContactChannelId: arnSchema.describe("The ARN of the contact channel to delete."),
    }),
  }),
  defineTool({
    name: "DeleteRotation",
    description:
      "Deletes a rotation from the system, removing it from every on-call schedule it belongs to.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the on-call rotation to delete."),
    }),
  }),
  defineTool({
    name: "DeleteRotationOverride",
    description: "Deletes an existing override for an on-call rotation.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the rotation that was overridden."),
      RotationOverrideId: uuidSchema.describe("The ID of the rotation override to delete."),
    }),
  }),
  defineTool({
    name: "DescribeEngagement",
    description:
      "Describes the engagement to a contact or escalation plan that occurred during an incident.",
    inputSchema: z.object({
      EngagementId: arnSchema.describe("The ARN of the engagement to describe."),
    }),
  }),
  defineTool({
    name: "DescribePage",
    description: "Lists details of the engagement to a contact channel.",
    inputSchema: z.object({
      PageId: arnSchema.describe("The ID of the engagement to a contact channel."),
    }),
  }),
  defineTool({
    name: "GetContact",
    description: "Retrieves information about the specified contact or escalation plan.",
    inputSchema: z.object({
      ContactId: arnSchema.describe("The ARN of the contact or escalation plan."),
    }),
  }),
  defineTool({
    name: "GetContactChannel",
    description: "Lists details about a specific contact channel.",
    inputSchema: z.object({
      ContactChannelId: arnSchema.describe("The ARN of the contact channel."),
    }),
  }),
  defineTool({
    name: "GetContactPolicy",
    description: "Retrieves the resource policy attached to the specified contact or escalation plan.",
    inputSchema: z.object({
      ContactArn: arnSchema.describe("The ARN of the contact or escalation plan."),
    }),
  }),
  defineTool({
    name: "GetRotation",
    description: "Retrieves information about an on-call rotation.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the on-call rotation."),
    }),
  }),
  defineTool({
    name: "GetRotationOverride",
    description: "Retrieves information about an override to an on-call rotation.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the overridden rotation."),
      RotationOverrideId: uuidSchema.describe("The ID of the rotation override."),
    }),
  }),
  defineTool({
    name: "ListContactChannels",
    description: "Lists all contact channels for the specified contact.",
    inputSchema: z.object({
      ContactId: arnSchema.describe("The ARN of the contact."),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListContacts",
    description: "Lists all contacts and escalation plans in Incident Manager.",
    inputSchema: z.object({
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
      AliasPrefix: contactAliasSchema
        .describe("List only contacts whose alias starts with this prefix.")
        .optional(),
      Type: contactTypeSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListEngagements",
    description: "Lists all engagements that have happened in an incident.",
    inputSchema: z.object({
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
      IncidentId: z
        .string()
        .max(1024)
        .regex(/^[\\a-zA-Z0-9_@#%*+=:?./!\s-]*$/)
        .describe("The ARN of the incident to list engagements for.")
        .optional(),
      TimeRangeValue: timeRangeSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListPageReceipts",
    description: "Lists all of the engagements to contact channels that have been acknowledged.",
    inputSchema: z.object({
      PageId: arnSchema.describe("The ARN of the engagement to a contact channel."),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListPageResolutions",
    description:
      "Returns the resolution path of an engagement: escalation plan, on-call schedule and contact.",
    inputSchema: z.object({
      NextToken: nextTokenSchema,
      PageId: arnSchema.describe("The ARN of the contact engaged for the incident."),
    }),
  }),
  defineTool({
    name: "ListPagesByContact",
    description: "Lists the engagements to a contact's contact channels.",
    inputSchema: z.object({
      ContactId: arnSchema.describe("The ARN of the contact to list engagements for."),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListPagesByEngagement",
    description: "Lists the engagements to contact channels that occurred by engaging a contact.",
    inputSchema: z.object({
      EngagementId: arnSchema.describe("The ARN of the engagement."),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListPreviewRotationShifts",
    description:
      "Returns a list of shifts based on rotation configuration parameters, populating the Preview calendar.",
    inputSchema: z.object({
      RotationStartTime: dateTimeSchema
        .describe("When the rotation would begin; the first shift is calculated from it.")
        .optional(),
      StartTime: dateTimeSchema
        .describe("Filters the range of calculated shifts in the response.")
        .optional(),
      EndTime: dateTimeSchema.describe("When the rotation shift would end."),
      Members: z.array(memberSchema).min(1).max(30).describe("The contacts assigned to a rotation."),
      TimeZoneId: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[:a-zA-Z0-9_\-\s.\\/]*$/)
        .describe("The IANA time zone the rotation would be based on."),
      Recurrence: recurrenceSchema,
      Overrides: z
        .array(previewOverrideSchema)
        .describe("Changes that would be made in a rotation override.")
        .optional(),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListRotationOverrides",
    description: "Retrieves a list of overrides currently specified for an on-call rotation.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the rotation."),
      StartTime: dateTimeSchema.describe("The beginning of the time range for listing overrides."),
      EndTime: dateTimeSchema.describe("The end of the time range for listing overrides."),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListRotationShifts",
    description: "Returns a list of shifts generated by an existing rotation in the system.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the rotation to retrieve shift information about."),
      StartTime: dateTimeSchema.describe("The beginning of the time range to list shifts for.").optional(),
      EndTime: dateTimeSchema.describe("The end of the time range to list shifts for."),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListRotations",
    description: "Retrieves a list of on-call rotations.",
    inputSchema: z.object({
      RotationNamePrefix: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9_\-\s.]*$/)
        .describe("Filter rotations whose names share this prefix.")
        .optional(),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags of an escalation plan or contact.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
    }),
  }),
  defineTool({
    name: "PutContactPolicy",
    description:
      "Adds a resource policy to a contact or escalation plan to share it using Resource Access Manager.",
    inputSchema: z.object({
      ContactArn: arnSchema.describe("The ARN of the contact or escalation plan."),
      Policy: z.string().min(1).max(395000).regex(/.*\S.*/).describe("Details of the resource policy."),
    }),
  }),
  defineTool({
    name: "SendActivationCode",
    description: "Sends an activation code to a contact channel.",
    inputSchema: z.object({
      ContactChannelId: arnSchema.describe("The ARN of the contact channel."),
    }),
  }),
  defineTool({
    name: "StartEngagement",
    description:
      "Starts an engagement to a contact or escalation plan, engaging each contact in the incident.",
    inputSchema: z.object({
      ContactId: arnSchema.describe("The ARN of the contact being engaged."),
      Sender: z
        .string()
        .max(255)
        .regex(/^[\\a-zA-Z0-9_@#%*+=:?./!\s-]*$/)
        .describe("The user that started the engagement."),
      Subject: z.string().min(1).max(2048).describe("The secure subject for VOICE or EMAIL engagements."),
      Content: z.string().min(1).max(8192).describe("The secure content for VOICE or EMAIL engagements."),
      PublicSubject: z
        .string()
        .min(1)
        .max(2048)
        .describe("The insecure subject for SMS engagements.")
        .optional(),
      PublicContent: z
        .string()
        .min(1)
        .max(8192)
        .describe("The insecure content for SMS engagements.")
        .optional(),
      IncidentId: z
        .string()
        .max(1024)
        .regex(/^[\\a-zA-Z0-9_@#%*+=:?./!\s-]*$/)
        .describe("The ARN of the incident the engagement is part of.")
        .optional(),
      IdempotencyToken: idempotencyTokenSchema,
    }),
  }),
  defineTool({
    name: "StopEngagement",
    description: "Stops an engagement before it finishes the final stage of the plan.",
    inputSchema: z.object({
      EngagementId: arnSchema.describe("The ARN of the engagement."),
      Reason: z
        .string()
        .max(255)
        .describe("The reason that you're stopping the engagement.")
        .optional(),
    }),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags a contact or escalation plan.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      Tags: tagsSchema,
    }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from the specified resource.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      TagKeys: tagKeyListSchema,
    }),
  }),
  defineTool({
    name: "UpdateContact",
    description: "Updates the contact or escalation plan specified.",
    inputSchema: z.object({
      ContactId: arnSchema.describe("The ARN of the contact or escalation plan to update."),
      DisplayName: contactNameSchema,
      Plan: planSchema.optional(),
    }),
  }),
  defineTool({
    name: "UpdateContactChannel",
    description: "Updates a contact's contact channel.",
    inputSchema: z.object({
      ContactChannelId: arnSchema.describe("The ARN of the contact channel to update."),
      Name: channelNameSchema.optional(),
      DeliveryAddress: addressSchema.optional(),
    }),
  }),
  defineTool({
    name: "UpdateRotation",
    description: "Updates the information specified for an on-call rotation.",
    inputSchema: z.object({
      RotationId: arnSchema.describe("The ARN of the rotation to update."),
      ContactIds: z
        .array(arnSchema)
        .min(0)
        .max(25)
        .describe("The ARNs of the contacts to include in the updated rotation, in shift order.")
        .optional(),
      StartTime: dateTimeSchema.describe("When the rotation goes into effect.").optional(),
      TimeZoneId: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[:a-zA-Z0-9_\-\s.\\/]*$/)
        .describe("The IANA time zone the updated rotation's activity is based on.")
        .optional(),
      Recurrence: recurrenceSchema,
    }),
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
  client?: SsmContactsClient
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
