import { z } from "zod";
import {
  filterSchema,
  jobCollectionNameSchema,
  jobNameSchema,
  resourceGroupNameSchema,
  skipSchema,
  subscriptionIdSchema,
  topSchema,
} from "./common";
import { jobCollectionDefinitionSchema, jobDefinitionSchema } from "./job";

export const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

export const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

export const jobCollectionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
  })
  .strict();

export const jobCollectionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    body: jobCollectionDefinitionSchema.describe("The job collection definition."),
  })
  .strict();

export const listJobsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    top: topSchema,
    skip: skipSchema,
    filter: filterSchema,
  })
  .strict();

export const jobKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    jobName: jobNameSchema,
  })
  .strict();

export const jobBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    jobName: jobNameSchema,
    body: jobDefinitionSchema.describe("The job definition."),
  })
  .strict();

export const listJobHistorySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    jobName: jobNameSchema,
    top: topSchema,
    skip: skipSchema,
    filter: filterSchema,
  })
  .strict();
