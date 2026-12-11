import { z } from "zod";
import type { JobCollectionDefinition, JobDefinition } from "../types";
import {
  httpRequestSchema,
  jobActionTypeSchema,
  recurrenceFrequencySchema,
  retryPolicySchema,
  serviceBusQueueMessageSchema,
  serviceBusTopicMessageSchema,
  storageQueueMessageSchema,
} from "./common";

export const jobErrorActionSchema = z
  .object({
    type: jobActionTypeSchema.optional(),
    request: httpRequestSchema.optional(),
    queueMessage: storageQueueMessageSchema.optional(),
    serviceBusQueueMessage: serviceBusQueueMessageSchema.optional(),
    serviceBusTopicMessage: serviceBusTopicMessageSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
  })
  .strict();

export const jobActionSchema = z
  .object({
    type: jobActionTypeSchema.optional(),
    request: httpRequestSchema.optional(),
    queueMessage: storageQueueMessageSchema.optional(),
    serviceBusQueueMessage: serviceBusQueueMessageSchema.optional(),
    serviceBusTopicMessage: serviceBusTopicMessageSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
    errorAction: jobErrorActionSchema.optional(),
  })
  .strict();

export const jobRecurrenceSchema = z
  .object({
    frequency: recurrenceFrequencySchema.optional(),
    interval: z.number().int().optional(),
    count: z.number().int().optional(),
    endTime: z.string().optional(),
    schedule: z
      .object({
        minutes: z.array(z.number().int()).optional(),
        hours: z.array(z.number().int()).optional(),
        monthDays: z.array(z.number().int()).optional(),
        weekDays: z
          .array(z.enum(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]))
          .optional(),
        monthlyOccurrences: z
          .array(
            z
              .object({
                day: z
                  .enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"])
                  .optional(),
                Occurrence: z.number().int().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const jobDefinitionSchema: z.ZodType<JobDefinition> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        startTime: z.string().optional(),
        action: jobActionSchema.optional(),
        recurrence: jobRecurrenceSchema.optional(),
        state: z.enum(["Enabled", "Disabled", "Faulted", "Completed"]).optional(),
        status: z
          .object({
            executionCount: z.number().int().optional(),
            failureCount: z.number().int().optional(),
            faultedCount: z.number().int().optional(),
            lastExecutionTime: z.string().optional(),
            nextExecutionTime: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const jobCollectionDefinitionSchema: z.ZodType<JobCollectionDefinition> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        sku: z
          .object({ name: z.enum(["Standard", "Free", "P10Premium", "P20Premium"]).optional() })
          .strict()
          .optional(),
        state: z.enum(["Enabled", "Disabled", "Suspended", "Deleted"]).optional(),
        quota: z
          .object({
            maxJobCount: z.number().int().optional(),
            maxJobOccurrence: z.number().int().optional(),
            maxRecurrence: z
              .object({
                frequency: recurrenceFrequencySchema.optional(),
                interval: z.number().int().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
