/**
 * Zod input schemas of the Model Management MCP server: one strict schema per
 * OpenAPI operation, composed from shared parameter and body pieces.
 */
import { z } from "zod";

const stringMap = z.record(z.string(), z.string());

export const scope = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)"),
  resourceGroup: z.string().min(1).optional().describe("Resource group of the workspace (defaults to the client one)"),
  workspace: z.string().min(1).optional().describe("Machine Learning workspace name (defaults to the client one)"),
};

const tags = z.string().optional().describe("Comma separated tags filter, e.g. key1,key2=value2");
const properties = z.string().optional().describe("Comma separated properties filter, e.g. key1,key2=value2");
const count = z.number().int().positive().optional().describe("Number of items to retrieve in a page");
const skipToken = z.string().optional().describe("Continuation token for the next page");
const ordering = z
  .enum(["CreatedAtDesc", "CreatedAtAsc", "UpdatedAtDesc", "UpdatedAtAsc"])
  .optional()
  .describe("Ordering of the returned list");

const artifactDetails = z.object({ id: z.string().optional(), prefix: z.string().optional() }).strict();
const assetBody = z
  .object({
    artifacts: z.array(artifactDetails).optional(),
    createdTime: z.string().optional(),
    description: z.string().optional(),
    id: z.string().optional(),
    kvTags: stringMap.optional(),
    meta: stringMap.optional(),
    name: z.string().min(1),
    properties: stringMap.optional(),
    runid: z.string().optional(),
  })
  .strict();

const jsonPatch = z
  .array(
    z
      .object({
        from: z.string().optional(),
        op: z.string().min(1),
        path: z.string().min(1),
        value: z.unknown().optional(),
      })
      .strict()
  )
  .min(1)
  .describe("RFC 6902 JSON Patch operations");

const profileBody = z
  .object({
    description: z.string().optional(),
    inputData: z.string().optional(),
    kvTags: stringMap.optional(),
    name: z.string().min(1),
    properties: stringMap.optional(),
  })
  .strict();

const modelBody = z
  .object({
    datasets: z.array(z.object({ id: z.string().optional(), name: z.string().optional() }).strict()).optional(),
    description: z.string().optional(),
    experimentName: z.string().optional(),
    framework: z.string().optional(),
    frameworkVersion: z.string().optional(),
    kvTags: stringMap.optional(),
    mimeType: z.string().min(1),
    name: z.string().min(1),
    parentModelId: z.string().optional(),
    properties: stringMap.optional(),
    runId: z.string().optional(),
    unpack: z.boolean().optional(),
    url: z.string().min(1),
    version: z.number().int().optional(),
  })
  .strict();

const environmentAsset = z
  .object({
    id: z.string().optional(),
    mimeType: z.string().optional(),
    unpack: z.boolean().optional(),
    url: z.string().optional(),
  })
  .strict();

const serviceBody = z
  .object({
    computeType: z.enum(["ACI", "AKS", "AMLCOMPUTE", "IOT", "AKSENDPOINT", "UNKNOWN"]),
    deploymentType: z.enum(["GRPCRealtimeEndpoint", "HttpRealtimeEndpoint", "Batch"]).optional(),
    description: z.string().optional(),
    environmentImageRequest: z
      .object({
        assets: z.array(environmentAsset).optional(),
        driverProgram: z.string().optional(),
        environment: z
          .object({
            environmentVariables: stringMap.optional(),
            inferencingStackVersion: z.string().optional(),
            name: z.string().optional(),
            version: z.string().optional(),
          })
          .strict()
          .optional(),
        modelIds: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    imageId: z.string().optional(),
    keys: z.object({ primaryKey: z.string().optional(), secondaryKey: z.string().optional() }).strict().optional(),
    kvTags: stringMap.optional(),
    location: z.string().optional(),
    name: z.string().min(1),
    properties: stringMap.optional(),
  })
  .strict();

const regenerateKeysBody = z
  .object({
    keyType: z.number().int().min(0).max(1).optional().describe("0 = Primary, 1 = Secondary"),
    keyValue: z.string().optional(),
  })
  .strict();

const idPath = z.string().min(1).describe("Resource id within the workspace");
const imageIdPath = z.string().min(1).describe("The Image Id");

export const assetsListSchema = z
  .object({ ...scope, runId: z.string().optional(), name: z.string().optional(), count, skipToken, tags, properties, orderby: ordering })
  .strict();
export const assetCreateSchema = z.object({ ...scope, body: assetBody }).strict();
export const assetIdSchema = z.object({ ...scope, id: idPath }).strict();
export const assetPatchSchema = z.object({ ...scope, id: idPath, body: jsonPatch }).strict();
export const profilesListSchema = z
  .object({ ...scope, imageId: imageIdPath, name: z.string().optional(), description: z.string().optional(), tags, properties, count, skipToken, orderBy: ordering })
  .strict();
export const profileCreateSchema = z.object({ ...scope, imageId: imageIdPath, body: profileBody }).strict();
export const profileIdSchema = z.object({ ...scope, imageId: imageIdPath, id: idPath }).strict();
export const modelsListSchema = z
  .object({ ...scope, name: z.string().optional(), framework: z.string().optional(), description: z.string().optional(), count, skipToken, tags, properties, runId: z.string().optional(), orderBy: ordering })
  .strict();
export const modelRegisterSchema = z.object({ ...scope, body: modelBody }).strict();
export const modelIdSchema = z.object({ ...scope, id: idPath }).strict();
export const modelPatchSchema = z.object({ ...scope, id: idPath, body: jsonPatch }).strict();
export const modelMetricsSchema = z.object({ ...scope, id: idPath, startDate: z.string().optional(), endDate: z.string().optional() }).strict();
export const operationIdSchema = z.object({ ...scope, id: idPath }).strict();
export const servicesListSchema = z
  .object({ ...scope, imageId: z.string().optional(), imageName: z.string().optional(), modelId: z.string().optional(), modelName: z.string().optional(), name: z.string().optional(), count, computeType: z.string().optional(), skipToken, tags, properties, expand: z.boolean().optional(), orderby: ordering })
  .strict();
export const serviceCreateSchema = z.object({ ...scope, body: serviceBody }).strict();
export const serviceIdSchema = z.object({ ...scope, id: idPath }).strict();
export const serviceGetSchema = z.object({ ...scope, id: idPath, expand: z.boolean().optional() }).strict();
export const servicePatchSchema = z.object({ ...scope, id: idPath, body: jsonPatch }).strict();
export const serviceRegenerateSchema = z.object({ ...scope, id: idPath, body: regenerateKeysBody }).strict();
