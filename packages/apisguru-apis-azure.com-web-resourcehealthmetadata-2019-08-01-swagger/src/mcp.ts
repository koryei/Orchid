import { z } from "zod";
import {
  ResourceHealthMetadataClient,
  type ClientOptions,
  type ResourceHealthMetadataCollection,
} from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID. This is a GUID-formatted string.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const siteName = z.string().min(1).describe("Name of web app.");
const slotName = z
  .string()
  .min(1)
  .describe("Name of web app slot. If not specified then will default to production slot.");

const collectionOutput = z.object({
  nextLink: z.string().optional(),
  value: z.array(z.record(z.unknown())),
});

export const ResourceHealthMetadataListInput = z.object({ subscriptionId }).strict();
export const ResourceHealthMetadataListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName })
  .strict();
export const ResourceHealthMetadataListBySiteInput = z
  .object({ subscriptionId, resourceGroupName, name: siteName })
  .strict();
export const ResourceHealthMetadataGetBySiteInput = z
  .object({ subscriptionId, resourceGroupName, name: siteName })
  .strict();
export const ResourceHealthMetadataListBySiteSlotInput = z
  .object({ subscriptionId, resourceGroupName, name: siteName, slot: slotName })
  .strict();
export const ResourceHealthMetadataGetBySiteSlotInput = z
  .object({ subscriptionId, resourceGroupName, name: siteName, slot: slotName })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly outputSchema?: z.ZodType<TOutput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function toCollectionJson(collection: ResourceHealthMetadataCollection): Record<string, unknown> {
  const out: Record<string, unknown> = { value: collection.value };
  if (collection.nextLink !== undefined) {
    out.nextLink = collection.nextLink;
  }
  return out;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ResourceHealthMetadataClient(options);
  return [
    {
      name: "resource_health_metadata_list",
      description:
        "List all ResourceHealthMetadata for all sites in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_List",
      inputSchema: ResourceHealthMetadataListInput,
      outputSchema: collectionOutput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceHealthMetadataListInput.parse(input);
        return toCollectionJson(await client.list(parsed));
      },
    },
    {
      name: "resource_health_metadata_list_by_resource_group",
      description:
        "List all ResourceHealthMetadata for all sites in the resource group in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_ListByResourceGroup",
      inputSchema: ResourceHealthMetadataListByResourceGroupInput,
      outputSchema: collectionOutput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceHealthMetadataListByResourceGroupInput.parse(input);
        return toCollectionJson(await client.listByResourceGroup(parsed));
      },
    },
    {
      name: "resource_health_metadata_list_by_site",
      description:
        "Gets the category of ResourceHealthMetadata to use for the given site as a collection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_ListBySite",
      inputSchema: ResourceHealthMetadataListBySiteInput,
      outputSchema: collectionOutput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceHealthMetadataListBySiteInput.parse(input);
        return toCollectionJson(await client.listBySite(parsed));
      },
    },
    {
      name: "resource_health_metadata_get_by_site",
      description: "Gets the category of ResourceHealthMetadata to use for the given site.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata/default",
      operationId: "ResourceHealthMetadata_GetBySite",
      inputSchema: ResourceHealthMetadataGetBySiteInput,
      outputSchema: z.record(z.unknown()),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceHealthMetadataGetBySiteInput.parse(input);
        return client.getBySite(parsed);
      },
    },
    {
      name: "resource_health_metadata_list_by_site_slot",
      description:
        "Gets the category of ResourceHealthMetadata to use for the given site slot as a collection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_ListBySiteSlot",
      inputSchema: ResourceHealthMetadataListBySiteSlotInput,
      outputSchema: collectionOutput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceHealthMetadataListBySiteSlotInput.parse(input);
        return toCollectionJson(await client.listBySiteSlot(parsed));
      },
    },
    {
      name: "resource_health_metadata_get_by_site_slot",
      description: "Gets the category of ResourceHealthMetadata to use for the given site slot.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata/default",
      operationId: "ResourceHealthMetadata_GetBySiteSlot",
      inputSchema: ResourceHealthMetadataGetBySiteSlotInput,
      outputSchema: z.record(z.unknown()),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceHealthMetadataGetBySiteSlotInput.parse(input);
        return client.getBySiteSlot(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
