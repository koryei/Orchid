import { z } from "zod";
import { NumbersClient, SDK_ENDPOINTS, pathParamNames, type SdkEndpoint } from "./client";
import { clientMethod } from "./mcp-invoke";
import { MAX_PAYLOAD_DEPTH, assertSafePayload } from "./security";

/** A single MCP tool exposing one Twilio Numbers operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: NumbersClient) => Promise<unknown>;
}

/** Deep-nesting ceiling for free-form `Attributes` documents. */
const MAX_ATTRIBUTES_DEPTH = MAX_PAYLOAD_DEPTH;
/** Leaf-value ceiling for free-form `Attributes` documents. */
const MAX_ATTRIBUTES_NODES = 1000;
/** Length ceiling for a single `Attributes` string. */
const MAX_ATTRIBUTES_STRING = 4096;

/**
 * Measures the depth, node count and longest string of a value, refusing
 * anything a hostile payload could use to exhaust the process.
 */
function inspectBounded(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_ATTRIBUTES_NODES) {
      throw new Error(`Attributes must not contain more than ${MAX_ATTRIBUTES_NODES} values`);
    }
    if (depth > MAX_ATTRIBUTES_DEPTH) {
      throw new Error(`Attributes must not be nested deeper than ${MAX_ATTRIBUTES_DEPTH} levels`);
    }
    if (typeof node === "string" && node.length > MAX_ATTRIBUTES_STRING) {
      throw new Error(`Attributes string values must be at most ${MAX_ATTRIBUTES_STRING} characters`);
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    const children: unknown[] = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      walk(child, depth + 1);
    }
  };
  walk(value, 0);
}

/** Zod schema for a bounded, flat-ish JSON attribute bag. */
const attributes = z
  .record(z.string(), z.unknown())
  .superRefine((value, ctx) => {
    try {
      inspectBounded(value);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err instanceof Error ? err.message : "Attributes payload rejected",
      });
    }
  })
  .describe("End-user or document attributes derived from its type");

const sid = z.string().min(1).max(64).describe("Twilio resource SID, e.g. BUxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx");

const pagination = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("How many resources to return per page (max 1000)"),
  Page: z.number().int().min(0).optional().describe("Page index, used for client state"),
  PageToken: z.string().max(1024).optional().describe("Page token provided by the API"),
};

const bundleStatus = z
  .enum(["draft", "pending-review", "in-review", "twilio-rejected", "twilio-approved", "provisionally-approved"])
  .describe("Verification status of the Bundle resource");

const endUserType = z.enum(["individual", "business"]).describe("Type of end user");

const httpMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]).describe("HTTP method for webhooks");

const webhookUrl = z.string().max(2048);

const createAuthorizationDocument = z
  .object({
    AddressSid: sid.describe("Address SID (AD...) of the authorized signer"),
    Email: z.string().min(1).max(320).describe("Email the AuthorizationDocument is sent to for signing"),
    ContactPhoneNumber: z.string().min(1).max(32).describe("Contact phone number of the authorized signer"),
    HostedNumberOrderSids: z.array(sid).min(1).max(100).describe("HostedNumberOrder SIDs to authorize"),
    CcEmails: z.array(z.string().max(320)).max(100).optional().describe("Emails copied on the document"),
    ContactTitle: z.string().max(128).optional().describe("Title of the authorized signer"),
  })
  .strict();

const createHostedNumberOrder = z
  .object({
    PhoneNumber: z.string().min(1).max(32).describe("Number to host in E.164 format"),
    ContactPhoneNumber: z.string().min(1).max(32).describe("Contact phone number of the authorized signer"),
    AddressSid: sid.describe("Address SID of the number owner"),
    Email: z.string().min(1).max(320).describe("Email of the number owner"),
    AccountSid: sid.optional().describe("Subaccount to add the HostedNumberOrder to"),
    CcEmails: z.array(z.string().max(320)).max(100).optional().describe("Emails carbon copied on the LOA"),
    ContactTitle: z.string().max(128).optional().describe("Title of the authorized signer"),
    FriendlyName: z.string().max(128).optional().describe("Human readable description of the resource"),
    SmsApplicationSid: sid.optional().describe("Application SID handling inbound SMS"),
    SmsCapability: z.boolean().optional().describe("Host the SMS capability on Twilio's platform"),
    SmsFallbackMethod: httpMethod.optional(),
    SmsFallbackUrl: webhookUrl.optional(),
    SmsMethod: httpMethod.optional(),
    SmsUrl: webhookUrl.optional(),
    StatusCallbackMethod: httpMethod.optional(),
    StatusCallbackUrl: webhookUrl.optional(),
  })
  .strict();

const createBundle = z
  .object({
    FriendlyName: z.string().min(1).max(128).describe("String assigned to describe the resource"),
    Email: z.string().min(1).max(320).describe("Email address receiving Bundle status updates"),
    EndUserType: endUserType.optional(),
    IsoCountry: z.string().max(2).optional().describe("ISO country code of the Bundle's phone number"),
    NumberType: z.string().max(64).optional().describe("Type of phone number of the ownership request"),
    RegulationSid: sid.optional().describe("Regulation SID associated with the Bundle"),
    StatusCallback: webhookUrl.optional(),
  })
  .strict();

const createBundleCopy = z
  .object({ FriendlyName: z.string().max(128).optional().describe("String assigned to describe the copied bundle") })
  .strict();

const createItemAssignment = z
  .object({ ObjectSid: sid.describe("SID of an object bag holding the different items") })
  .strict();

const createReplaceItems = z
  .object({ FromBundleSid: sid.describe("Source bundle SID to copy item assignments from") })
  .strict();

const createEndUser = z
  .object({
    FriendlyName: z.string().min(1).max(128).describe("String assigned to describe the resource"),
    Type: endUserType,
    Attributes: attributes.optional(),
  })
  .strict();

const createSupportingDocument = z
  .object({
    FriendlyName: z.string().min(1).max(128).describe("String assigned to describe the resource"),
    Type: z.string().min(1).max(64).describe("Type of the Supporting Document"),
    Attributes: attributes.optional(),
  })
  .strict();

const updateBundle = z
  .object({
    Email: z.string().max(320).optional().describe("Email address receiving Bundle status updates"),
    FriendlyName: z.string().max(128).optional().describe("String assigned to describe the resource"),
    Status: bundleStatus.optional(),
    StatusCallback: webhookUrl.optional(),
  })
  .strict();

const updateEndUser = z
  .object({
    Attributes: attributes.optional(),
    FriendlyName: z.string().max(128).optional().describe("Describes the resource"),
  })
  .strict();

const updateSupportingDocument = z
  .object({
    Attributes: attributes.optional(),
    FriendlyName: z.string().max(128).optional().describe("Describes the resource"),
  })
  .strict();

/** Request body of one operation, flat by default or nested under `body`. */
interface BodySpec {
  readonly schema: z.ZodObject<z.ZodRawShape>;
  readonly nested: boolean;
}

/** Body schema per operation; operations without a body are absent. */
const BODIES: Readonly<Record<string, BodySpec>> = {
  createAuthorizationDocument: { schema: createAuthorizationDocument, nested: false },
  createHostedNumberOrder: { schema: createHostedNumberOrder, nested: false },
  createBundle: { schema: createBundle, nested: false },
  createEndUser: { schema: createEndUser, nested: false },
  createSupportingDocument: { schema: createSupportingDocument, nested: false },
  createBundleCopy: { schema: createBundleCopy, nested: true },
  createItemAssignment: { schema: createItemAssignment, nested: true },
  createReplaceItems: { schema: createReplaceItems, nested: true },
  updateBundle: { schema: updateBundle, nested: true },
  updateEndUser: { schema: updateEndUser, nested: true },
  updateSupportingDocument: { schema: updateSupportingDocument, nested: true },
};

/** `listAuthorizationDocuments` becomes `list_authorization_documents`. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** True for the paginated collection operations. */
function isList(operationId: string): boolean {
  return operationId.startsWith("list");
}

/** Builds the strict input schema of one operation. */
function inputSchemaFor(endpoint: SdkEndpoint): z.ZodTypeAny {
  const names = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = sid.describe(`Path parameter ${name}`);
  }
  if (endpoint.method === "GET" && isList(endpoint.operationId)) {
    Object.assign(shape, pagination);
    // List filters are forwarded verbatim; the typed fields above stay validated.
    return z.object(shape).catchall(z.unknown());
  }
  const body = BODIES[endpoint.operationId];
  if (body) {
    if (body.nested) {
      shape.body = body.schema;
    } else {
      Object.assign(shape, body.schema.shape);
    }
  }
  return z.object(shape).strict();
}

/** Collects the flat body fields of an operation, ignoring path parameters. */
function flatBody(input: Record<string, unknown>, names: readonly string[]): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && !names.includes(key)) {
      body[key] = value;
    }
  }
  return body;
}

/** Builds one MCP tool from one OpenAPI operation. */
function buildTool(endpoint: SdkEndpoint): McpTool {
  const names = pathParamNames(endpoint.path);
  const schema = inputSchemaFor(endpoint);
  const body = BODIES[endpoint.operationId];
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: async (args: unknown, client: NumbersClient): Promise<unknown> => {
      assertSafePayload(args);
      const input = schema.parse(args) as Record<string, unknown>;
      const positional: unknown[] = names.map((key) => input[key]);
      if (endpoint.method === "GET") {
        if (isList(endpoint.operationId)) {
          const query: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(input)) {
            if (value !== undefined && !names.includes(key)) {
              query[key] = value;
            }
          }
          positional.push(query);
        }
      } else if (body) {
        positional.push(body.nested ? input.body : flatBody(input, names));
      }
      return clientMethod(client, endpoint.operationId)(...positional);
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** In-flight authorization refresh shared by concurrent callers. */
let refreshInFlight: Promise<string | undefined> | null = null;

/**
 * Single-flight Authorization refresh: concurrent callers await the same
 * promise instead of each minting a new token, so a token can neither race nor
 * be replayed after it was rotated.
 */
export function refreshAuthorizationOnce(
  supplier: () => Promise<string | undefined> | string | undefined
): Promise<string | undefined> {
  if (refreshInFlight === null) {
    refreshInFlight = Promise.resolve()
      .then(() => supplier())
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: NumbersClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
