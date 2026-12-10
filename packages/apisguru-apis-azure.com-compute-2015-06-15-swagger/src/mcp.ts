import { z } from "zod";
import {
  ApiError,
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  MAX_SEGMENT_LENGTH,
  OrchidClient,
  SDK_ENDPOINTS,
  hasUnsafeKey,
  jsonDepth,
  jsonNodes,
  redactSecrets,
  sanitizeJsonValue,
  type ClientOptions,
  type HttpMethod,
  type JsonObject,
  type QueryValue,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export type McpTextContent = { readonly type: "text"; readonly text: string };

/** Result envelope returned by an MCP tool handler. */
export type McpToolResult = { readonly content: readonly McpTextContent[]; readonly isError?: boolean };

/** A semantic MCP tool bound to one OpenAPI operation. */
export type McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
};

/** Semantic MCP server exposing every operation of the Compute API. */
export type McpServer = {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
};

const SERVER_NAME = "apisguru-apis-azure.com-compute-2015-06-15-swagger";
const SERVER_VERSION = "2015-06-15";

/** Longest accepted free-form MCP string argument. */
export const MAX_INPUT_STRING = 512;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const noControlChars = (value: string): boolean => !CONTROL_CHARS.test(value);

/** Bounded, control-character-free string schema (ReDoS-safe by construction). */
export const safeString = z
  .string()
  .min(1)
  .max(MAX_INPUT_STRING)
  .refine(noControlChars, { message: "control characters are not allowed" });

/** Bounded path segment schema. */
const pathSegment = z
  .string()
  .min(1)
  .max(MAX_SEGMENT_LENGTH)
  .refine(noControlChars, { message: "control characters are not allowed" });

const top = z.number().int().min(1).max(1000);
const bodySchema = z.record(z.unknown());

function scanStrings(value: unknown, visit: (text: string) => boolean): boolean {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node === "string") {
      if (!visit(node)) {
        return false;
      }
    } else if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push(entry);
      }
    } else if (node !== null && typeof node === "object") {
      for (const entry of Object.values(node as Record<string, unknown>)) {
        stack.push(entry);
      }
    }
  }
  return true;
}

/** Zod refinement rejecting prototype pollution, oversized and deeply nested inputs. */
function boundedJson(value: unknown, ctx: z.RefinementCtx): void {
  if (hasUnsafeKey(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "prototype-polluting key rejected" });
  }
  if (jsonDepth(value) > MAX_BODY_DEPTH) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `nesting deeper than ${MAX_BODY_DEPTH} rejected` });
  }
  if (jsonNodes(value, MAX_BODY_NODES) > MAX_BODY_NODES) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `more than ${MAX_BODY_NODES} nodes rejected` });
  }
  const stringsOk = scanStrings(value, (text) => text.length <= MAX_INPUT_STRING * 4 && noControlChars(text));
  if (!stringsOk) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "oversized or control-character string rejected" });
  }
}

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** Build a strict, bounded Zod schema for one operation. */
function operationSchema(path: string, method: HttpMethod): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of placeholders(path)) {
    shape[name] =
      name === "subscriptionId"
        ? pathSegment.optional().describe("Azure subscription id (defaults to the client)")
        : pathSegment.describe(`Path parameter ${name}`);
  }
  if (method === "GET") {
    shape.filter = safeString.optional().describe("OData filter expression ($filter)");
    shape.top = top.optional().describe("Maximum number of results ($top)");
    shape.orderby = safeString.optional().describe("OData ordering expression ($orderby)");
    shape.select = safeString.optional().describe("OData selection expression ($select)");
    shape.expand = safeString.optional().describe("OData expansion expression ($expand)");
  } else if (method !== "DELETE") {
    shape.body = bodySchema.optional().describe("JSON request body");
  }
  return z.object(shape).strict().superRefine(boundedJson);
}

/** Declarative MCP tool catalogue: name, operation and human description. */
type CatalogRow = readonly [name: string, operationId: string, description: string];

const CATALOG: readonly CatalogRow[] = [
  ["virtual_machine_images_list_publishers", "VirtualMachineImages_ListPublishers", "Gets a list of virtual machine image publishers for the specified Azure location."],
  ["virtual_machine_extension_images_list_types", "VirtualMachineExtensionImages_ListTypes", "Gets a list of virtual machine extension image types."],
  ["virtual_machine_extension_images_list_versions", "VirtualMachineExtensionImages_ListVersions", "Gets a list of virtual machine extension image versions."],
  ["virtual_machine_extension_images_get", "VirtualMachineExtensionImages_Get", "Gets a virtual machine extension image."],
  ["virtual_machine_images_list_offers", "VirtualMachineImages_ListOffers", "Gets a list of virtual machine image offers for the specified location and publisher."],
  ["virtual_machine_images_list_skus", "VirtualMachineImages_ListSkus", "Gets a list of virtual machine image SKUs for the specified location, publisher and offer."],
  ["virtual_machine_images_list", "VirtualMachineImages_List", "Gets a list of all virtual machine image versions for the specified location, publisher, offer and SKU."],
  ["virtual_machine_images_get", "VirtualMachineImages_Get", "Gets a virtual machine image."],
  ["usage_list", "Usage_List", "Gets the current compute resource usage information and limits for a location."],
  ["virtual_machine_sizes_list", "VirtualMachineSizes_List", "Lists all available virtual machine sizes for a subscription in a location."],
  ["virtual_machine_scale_sets_list_all", "VirtualMachineScaleSets_ListAll", "Gets a list of all VM scale sets in the subscription."],
  ["virtual_machines_list_all", "VirtualMachines_ListAll", "Lists all of the virtual machines in the specified subscription."],
  ["availability_sets_list", "AvailabilitySets_List", "Lists all availability sets in a resource group."],
  ["availability_sets_delete", "AvailabilitySets_Delete", "Delete an availability set."],
  ["availability_sets_get", "AvailabilitySets_Get", "Retrieves information about an availability set."],
  ["availability_sets_create_or_update", "AvailabilitySets_CreateOrUpdate", "Create or update an availability set."],
  ["availability_sets_list_available_sizes", "AvailabilitySets_ListAvailableSizes", "Lists all available virtual machine sizes for a new virtual machine in an existing availability set."],
  ["virtual_machine_scale_sets_list", "VirtualMachineScaleSets_List", "Gets a list of all VM scale sets under a resource group."],
  ["virtual_machine_scale_set_vms_list", "VirtualMachineScaleSetVMs_List", "Gets a list of all virtual machines in a VM scale set."],
  ["virtual_machine_scale_sets_delete", "VirtualMachineScaleSets_Delete", "Deletes a VM scale set."],
  ["virtual_machine_scale_sets_get", "VirtualMachineScaleSets_Get", "Display information about a virtual machine scale set."],
  ["virtual_machine_scale_sets_create_or_update", "VirtualMachineScaleSets_CreateOrUpdate", "Create or update a VM scale set."],
  ["virtual_machine_scale_sets_deallocate", "VirtualMachineScaleSets_Deallocate", "Deallocates specific virtual machines in a VM scale set, releasing compute resources."],
  ["virtual_machine_scale_sets_delete_instances", "VirtualMachineScaleSets_DeleteInstances", "Deletes virtual machines in a VM scale set."],
  ["virtual_machine_scale_sets_get_instance_view", "VirtualMachineScaleSets_GetInstanceView", "Gets the status of a VM scale set instance."],
  ["virtual_machine_scale_sets_update_instances", "VirtualMachineScaleSets_UpdateInstances", "Upgrades virtual machines to the latest SKU set in the VM scale set model."],
  ["virtual_machine_scale_sets_power_off", "VirtualMachineScaleSets_PowerOff", "Power off (stop) one or more virtual machines in a VM scale set."],
  ["virtual_machine_scale_sets_reimage", "VirtualMachineScaleSets_Reimage", "Reimages one or more virtual machines in a VM scale set."],
  ["virtual_machine_scale_sets_restart", "VirtualMachineScaleSets_Restart", "Restarts one or more virtual machines in a VM scale set."],
  ["virtual_machine_scale_sets_list_skus", "VirtualMachineScaleSets_ListSkus", "Gets a list of SKUs available for a VM scale set."],
  ["virtual_machine_scale_sets_start", "VirtualMachineScaleSets_Start", "Starts one or more virtual machines in a VM scale set."],
  ["virtual_machine_scale_set_vms_delete", "VirtualMachineScaleSetVMs_Delete", "Deletes a virtual machine from a VM scale set."],
  ["virtual_machine_scale_set_vms_get", "VirtualMachineScaleSetVMs_Get", "Gets a virtual machine from a VM scale set."],
  ["virtual_machine_scale_set_vms_deallocate", "VirtualMachineScaleSetVMs_Deallocate", "Deallocates a specific virtual machine in a VM scale set."],
  ["virtual_machine_scale_set_vms_get_instance_view", "VirtualMachineScaleSetVMs_GetInstanceView", "Gets the status of a virtual machine from a VM scale set."],
  ["virtual_machine_scale_set_vms_power_off", "VirtualMachineScaleSetVMs_PowerOff", "Power off (stop) a virtual machine in a VM scale set."],
  ["virtual_machine_scale_set_vms_reimage", "VirtualMachineScaleSetVMs_Reimage", "Reimages a specific virtual machine in a VM scale set."],
  ["virtual_machine_scale_set_vms_restart", "VirtualMachineScaleSetVMs_Restart", "Restarts a virtual machine in a VM scale set."],
  ["virtual_machine_scale_set_vms_start", "VirtualMachineScaleSetVMs_Start", "Starts a virtual machine in a VM scale set."],
  ["virtual_machines_list", "VirtualMachines_List", "Lists all of the virtual machines in the specified resource group."],
  ["virtual_machines_delete", "VirtualMachines_Delete", "The operation to delete a virtual machine."],
  ["virtual_machines_get", "VirtualMachines_Get", "Retrieves information about the model view or the instance view of a virtual machine."],
  ["virtual_machines_create_or_update", "VirtualMachines_CreateOrUpdate", "The operation to create or update a virtual machine."],
  ["virtual_machines_capture", "VirtualMachines_Capture", "Captures the VM by copying virtual hard disks and outputs a template for similar VMs."],
  ["virtual_machines_deallocate", "VirtualMachines_Deallocate", "Shuts down the virtual machine and releases the compute resources."],
  ["virtual_machine_extensions_delete", "VirtualMachineExtensions_Delete", "The operation to delete the extension."],
  ["virtual_machine_extensions_get", "VirtualMachineExtensions_Get", "The operation to get the extension."],
  ["virtual_machine_extensions_update", "VirtualMachineExtensions_Update", "The operation to update the extension."],
  ["virtual_machine_extensions_create_or_update", "VirtualMachineExtensions_CreateOrUpdate", "The operation to create or update the extension."],
  ["virtual_machines_generalize", "VirtualMachines_Generalize", "Sets the state of the virtual machine to generalized."],
  ["virtual_machines_power_off", "VirtualMachines_PowerOff", "The operation to power off (stop) a virtual machine."],
  ["virtual_machines_redeploy", "VirtualMachines_Redeploy", "Shuts down the virtual machine, moves it to a new node, and powers it back on."],
  ["virtual_machines_restart", "VirtualMachines_Restart", "The operation to restart a virtual machine."],
  ["virtual_machines_start", "VirtualMachines_Start", "The operation to start a virtual machine."],
  ["virtual_machines_list_available_sizes", "VirtualMachines_ListAvailableSizes", "Lists all available virtual machine sizes to which the specified virtual machine can be resized."],
];

const QUERY_KEYS = new Set(["filter", "top", "orderby", "select", "expand"]);

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/** Build a fully executable MCP tool from its catalogue row. */
function buildTool(row: CatalogRow, client: OrchidClient): McpTool {
  const [name, operationId, description] = row;
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId in MCP catalogue: ${operationId}`);
  }
  const method = endpoint.method as HttpMethod;
  const path = endpoint.path;
  const schema = operationSchema(path, method);
  const required = new Set(placeholders(path));

  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
        return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string | number> = {};
      const query: Record<string, QueryValue> = {};
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined || key === "body") {
          continue;
        }
        if (required.has(key)) {
          pathParams[key] = value as string | number;
        } else if (QUERY_KEYS.has(key)) {
          query[`$${key}`] = value as string | number;
        }
      }
      const rawBody = method === "GET" || method === "DELETE" ? undefined : values.body;
      try {
        const body = rawBody === undefined ? undefined : (sanitizeJsonValue(rawBody) as JsonObject);
        const result = await client.send(method, path, { pathParams, query, body });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return CATALOG.map((row) => buildTool(row, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
