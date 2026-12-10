/**
 * Semantic MCP server for the 1Password Connect API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { ConnectClient } from "./client";
import { ConnectClient as ConnectClientImpl } from "./client";

/** Identifier of a Vault, Item or File. */
const uuid = z.string().min(1).max(128);

/** Enumerated Item categories accepted by the API. */
const itemCategory = z.enum([
  "LOGIN",
  "PASSWORD",
  "API_CREDENTIAL",
  "SERVER",
  "DATABASE",
  "CREDIT_CARD",
  "MEMBERSHIP",
  "PASSPORT",
  "SOFTWARE_LICENSE",
  "OUTDOOR_LICENSE",
  "SECURE_NOTE",
  "WIRELESS_ROUTER",
  "BANK_ACCOUNT",
  "DRIVER_LICENSE",
  "IDENTITY",
  "REWARD_PROGRAM",
  "DOCUMENT",
  "EMAIL_ACCOUNT",
  "SOCIAL_SECURITY_NUMBER",
  "MEDICAL_RECORD",
  "SSH_KEY",
  "CUSTOM",
]);

/** Field types accepted by the API. */
const fieldType = z.enum(["STRING", "EMAIL", "CONCEALED", "URL", "TOTP", "DATE", "MONTH_YEAR", "MENU"]);

/** Password generation recipe. */
export const generatorRecipeSchema = z
  .object({
    characterSets: z.array(z.enum(["LETTERS", "DIGITS", "SYMBOLS"])).max(3).optional(),
    excludeCharacters: z.string().optional(),
    length: z.number().int().min(1).max(64).optional(),
  })
  .strict();

/** A single Item field. */
export const fieldSchema = z
  .object({
    entropy: z.number().optional(),
    generate: z.boolean().optional(),
    id: z.string().min(1),
    label: z.string().optional(),
    purpose: z.enum(["", "USERNAME", "PASSWORD", "NOTES"]).optional(),
    recipe: generatorRecipeSchema.optional(),
    section: z.object({ id: z.string().optional() }).strict().optional(),
    type: fieldType,
    value: z.string().optional(),
  })
  .strict();

/** An Item document accepted by create and update operations. */
export const itemSchema = z
  .object({
    category: itemCategory,
    vault: z.object({ id: z.string().optional() }).strict(),
    title: z.string().optional(),
    tags: z.array(z.string()).optional(),
    favorite: z.boolean().optional(),
    fields: z.array(fieldSchema).optional(),
    sections: z.array(z.object({ id: z.string().optional(), label: z.string().optional() }).strict()).optional(),
    urls: z.array(z.object({ href: z.string(), label: z.string().optional(), primary: z.boolean().optional() }).strict()).optional(),
    version: z.number().int().optional(),
  })
  .strict();

/** A single RFC6902 JSON Patch operation. */
export const patchOperationSchema = z
  .object({
    op: z.enum(["add", "remove", "replace"]),
    path: z.string().min(1),
    value: z.unknown().optional(),
  })
  .strict();

/** Schema for tools that take no arguments. */
export const emptyInputSchema = z.object({}).strict();

/** Activity pagination arguments. */
export const activityInputSchema = z
  .object({
    limit: z.number().int().min(1).max(100).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict();

/** Vault collection filter arguments. */
export const vaultsInputSchema = z.object({ filter: z.string().optional() }).strict();

/** A Vault identifier. */
export const vaultInputSchema = z.object({ vaultUuid: uuid }).strict();

/** Vault Item collection arguments. */
export const vaultItemsInputSchema = z.object({ vaultUuid: uuid, filter: z.string().optional() }).strict();

/** Create Item arguments. */
export const createItemInputSchema = z.object({ vaultUuid: uuid, item: itemSchema }).strict();

/** Item address arguments. */
export const itemInputSchema = z.object({ vaultUuid: uuid, itemUuid: uuid }).strict();

/** Patch Item arguments. */
export const patchItemInputSchema = z
  .object({
    vaultUuid: uuid,
    itemUuid: uuid,
    patch: z.array(patchOperationSchema).min(1),
  })
  .strict();

/** Update Item arguments. */
export const updateItemInputSchema = z.object({ vaultUuid: uuid, itemUuid: uuid, item: itemSchema }).strict();

/** Item files arguments. */
export const itemFilesInputSchema = z
  .object({ vaultUuid: uuid, itemUuid: uuid, inline_files: z.boolean().optional() })
  .strict();

/** File details arguments. */
export const fileInputSchema = z
  .object({ vaultUuid: uuid, itemUuid: uuid, fileUuid: uuid, inline_files: z.boolean().optional() })
  .strict();

/** File content arguments. */
export const downloadFileInputSchema = z.object({ vaultUuid: uuid, itemUuid: uuid, fileUuid: uuid }).strict();

/** Encode bytes as base64 without relying on Node buffers. */
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: ConnectClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "get_api_activity",
    description:
      "Retrieve a list of API Requests that have been made against this Connect server, newest first, with limit/offset pagination.",
    method: "GET",
    path: "/activity",
    operationId: "GetApiActivity",
    inputSchema: activityInputSchema,
    handler: async (client, args) => {
      const input = activityInputSchema.parse(args);
      return client.getApiActivity(input);
    },
  },
  {
    name: "get_server_health",
    description: "Get the state of the Connect server and each of its registered dependencies.",
    method: "GET",
    path: "/health",
    operationId: "GetServerHealth",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.getServerHealth(),
  },
  {
    name: "get_heartbeat",
    description: "Ping the server for liveness. Returns a single dot when the server is alive.",
    method: "GET",
    path: "/heartbeat",
    operationId: "GetHeartbeat",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.getHeartbeat(),
  },
  {
    name: "get_prometheus_metrics",
    description: "Query the server for the Prometheus metrics it exposes in the text exposition format.",
    method: "GET",
    path: "/metrics",
    operationId: "GetPrometheusMetrics",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.getPrometheusMetrics(),
  },
  {
    name: "get_vaults",
    description: "Get all Vaults visible to the token, optionally filtered by a SCIM equality filter on the Vault name.",
    method: "GET",
    path: "/vaults",
    operationId: "GetVaults",
    inputSchema: vaultsInputSchema,
    handler: async (client, args) => {
      const input = vaultsInputSchema.parse(args);
      return client.getVaults(input);
    },
  },
  {
    name: "get_vault_by_id",
    description: "Get the details and metadata of a single Vault by its 26 character UUID.",
    method: "GET",
    path: "/vaults/{vaultUuid}",
    operationId: "GetVaultById",
    inputSchema: vaultInputSchema,
    handler: async (client, args) => {
      const input = vaultInputSchema.parse(args);
      return client.getVaultById(input.vaultUuid);
    },
  },
  {
    name: "get_vault_items",
    description: "Get all Items inside a Vault, optionally filtered by a SCIM equality filter on the Item title.",
    method: "GET",
    path: "/vaults/{vaultUuid}/items",
    operationId: "GetVaultItems",
    inputSchema: vaultItemsInputSchema,
    handler: async (client, args) => {
      const input = vaultItemsInputSchema.parse(args);
      return client.getVaultItems(input.vaultUuid, { filter: input.filter });
    },
  },
  {
    name: "create_vault_item",
    description: "Create a new Item inside a Vault from a FullItem document.",
    method: "POST",
    path: "/vaults/{vaultUuid}/items",
    operationId: "CreateVaultItem",
    inputSchema: createItemInputSchema,
    handler: async (client, args) => {
      const input = createItemInputSchema.parse(args);
      return client.createVaultItem(input.vaultUuid, input.item);
    },
  },
  {
    name: "delete_vault_item",
    description: "Delete an Item from a Vault. Returns the empty body of the 204 response.",
    method: "DELETE",
    path: "/vaults/{vaultUuid}/items/{itemUuid}",
    operationId: "DeleteVaultItem",
    inputSchema: itemInputSchema,
    handler: async (client, args) => {
      const input = itemInputSchema.parse(args);
      await client.deleteVaultItem(input.vaultUuid, input.itemUuid);
      return { deleted: true };
    },
  },
  {
    name: "get_vault_item_by_id",
    description: "Get the full details of a single Item inside a Vault.",
    method: "GET",
    path: "/vaults/{vaultUuid}/items/{itemUuid}",
    operationId: "GetVaultItemById",
    inputSchema: itemInputSchema,
    handler: async (client, args) => {
      const input = itemInputSchema.parse(args);
      return client.getVaultItemById(input.vaultUuid, input.itemUuid);
    },
  },
  {
    name: "patch_vault_item",
    description:
      "Apply an RFC6902 JSON Patch document to an Item or ItemField. Only add, remove and replace operations are supported.",
    method: "PATCH",
    path: "/vaults/{vaultUuid}/items/{itemUuid}",
    operationId: "PatchVaultItem",
    inputSchema: patchItemInputSchema,
    handler: async (client, args) => {
      const input = patchItemInputSchema.parse(args);
      return client.patchVaultItem(input.vaultUuid, input.itemUuid, input.patch);
    },
  },
  {
    name: "update_vault_item",
    description: "Replace an Item with a new FullItem document.",
    method: "PUT",
    path: "/vaults/{vaultUuid}/items/{itemUuid}",
    operationId: "UpdateVaultItem",
    inputSchema: updateItemInputSchema,
    handler: async (client, args) => {
      const input = updateItemInputSchema.parse(args);
      return client.updateVaultItem(input.vaultUuid, input.itemUuid, input.item);
    },
  },
  {
    name: "get_item_files",
    description: "Get all the files attached to an Item, optionally inlining base64 encoded contents.",
    method: "GET",
    path: "/vaults/{vaultUuid}/items/{itemUuid}/files",
    operationId: "GetItemFiles",
    inputSchema: itemFilesInputSchema,
    handler: async (client, args) => {
      const input = itemFilesInputSchema.parse(args);
      return client.getItemFiles(input.vaultUuid, input.itemUuid, { inline_files: input.inline_files });
    },
  },
  {
    name: "get_details_of_file_by_id",
    description: "Get the metadata of a single File attached to an Item.",
    method: "GET",
    path: "/vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}",
    operationId: "GetDetailsOfFileById",
    inputSchema: fileInputSchema,
    handler: async (client, args) => {
      const input = fileInputSchema.parse(args);
      return client.getDetailsOfFileById(input.vaultUuid, input.itemUuid, input.fileUuid, {
        inline_files: input.inline_files,
      });
    },
  },
  {
    name: "download_file_by_id",
    description: "Download the raw content of a File as base64, together with its content type and byte size.",
    method: "GET",
    path: "/vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}/content",
    operationId: "DownloadFileByID",
    inputSchema: downloadFileInputSchema,
    handler: async (client, args) => {
      const input = downloadFileInputSchema.parse(args);
      const raw = await client.downloadFileById(input.vaultUuid, input.itemUuid, input.fileUuid);
      const bytes = new Uint8Array(raw.content);
      return {
        status: raw.status,
        contentType: raw.headers.get("Content-Type"),
        size: bytes.byteLength,
        contentBase64: toBase64(bytes),
      };
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: ConnectClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: ConnectClient = new ConnectClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
