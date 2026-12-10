import { z } from "zod";
import { ApiKeysClient, type ClientOptions, type GoogleQueryParams, type V2Key } from "./client.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolConfig<T> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<T>;
  run: (input: T, client: ApiKeysClient) => Promise<unknown>;
}

const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project for quota and access."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol, for example raw or multipart."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media uploads."),
};

const nameShape = {
  name: z
    .string()
    .min(1)
    .describe(
      "Resource name of the API key, for example projects/123/locations/global/keys/abc. The only supported location is global."
    ),
};

const restrictionsShape = z
  .object({
    androidKeyRestrictions: z
      .object({
        allowedApplications: z
          .array(
            z.object({
              packageName: z.string().optional().describe("Package name of the Android application."),
              sha1Fingerprint: z.string().optional().describe("SHA1 fingerprint of the application."),
            })
          )
          .optional(),
      })
      .optional(),
    apiTargets: z
      .array(
        z.object({
          service: z.string().optional().describe("Canonical service name, for example translate.googleapis.com."),
          methods: z.array(z.string()).optional().describe("Allowed methods, * wildcard allowed at the end."),
        })
      )
      .optional(),
    browserKeyRestrictions: z
      .object({ allowedReferrers: z.array(z.string()).optional() })
      .optional(),
    iosKeyRestrictions: z.object({ allowedBundleIds: z.array(z.string()).optional() }).optional(),
    serverKeyRestrictions: z.object({ allowedIps: z.array(z.string()).optional() }).optional(),
  })
  .describe("Restrictions describing where the key may be used.");

const keyBodyShape = {
  displayName: z.string().max(63).optional().describe("Human-readable display name of the key."),
  restrictions: restrictionsShape.optional(),
  annotations: z
    .record(z.string())
    .optional()
    .describe("Unstructured key-value map stored alongside the key."),
};

function splitQuery(input: Record<string, unknown>): GoogleQueryParams {
  const query: GoogleQueryParams = {};
  for (const field of Object.keys(commonQueryShape) as (keyof typeof commonQueryShape)[]) {
    const value = input[field];
    if (value !== undefined) {
      (query as Record<string, unknown>)[field] = value;
    }
  }
  return query;
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  function defineTool<T>(config: ToolConfig<T>): McpTool {
    return {
      name: config.name,
      description: config.description,
      method: config.method,
      path: config.path,
      operationId: config.operationId,
      inputSchema: config.inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = config.inputSchema.parse(input);
        const client = new ApiKeysClient(options);
        return config.run(parsed, client);
      },
    };
  }

  return [
    defineTool({
      name: "lookupKey",
      description:
        "Find the parent project and resource name of the API key matching a key string. Requires the apikeys.keys.lookup permission on the parent project.",
      method: "GET",
      path: "/v2/keys:lookupKey",
      operationId: "apikeys.keys.lookupKey",
      inputSchema: z
        .object({
          keyString: z.string().min(1).optional().describe("Key string value whose owning project is looked up."),
          ...commonQueryShape,
        })
        .strict(),
      run: (input, client) => {
        const { keyString, ...rest } = input;
        return client.lookupKey({ ...splitQuery(rest), keyString });
      },
    }),
    defineTool({
      name: "deleteKey",
      description:
        "Delete an API key. The key stays retrievable for 30 days before it is purged. Key is a global resource, so location is always global.",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "apikeys.projects.locations.keys.delete",
      inputSchema: z
        .object({
          ...nameShape,
          etag: z
            .string()
            .optional()
            .describe("Etag known to the client for the expected state of the key, used for optimistic concurrency."),
          ...commonQueryShape,
        })
        .strict(),
      run: (input, client) => {
        const { name, etag, ...rest } = input;
        return client.deleteKey(name, { ...splitQuery(rest), etag });
      },
    }),
    defineTool({
      name: "getKey",
      description: "Get the metadata for an API key. The key string itself is not included in the response.",
      method: "GET",
      path: "/v2/{name}",
      operationId: "apikeys.projects.locations.keys.get",
      inputSchema: z.object({ ...nameShape, ...commonQueryShape }).strict(),
      run: (input, client) => {
        const { name, ...rest } = input;
        return client.getKey(name, splitQuery(rest));
      },
    }),
    defineTool({
      name: "patchKey",
      description:
        "Patch the modifiable fields of an API key. Mutable fields are display_name, restrictions and annotations.",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "apikeys.projects.locations.keys.patch",
      inputSchema: z
        .object({
          ...nameShape,
          updateMask: z
            .string()
            .optional()
            .describe("Field mask listing the fields to update. * replaces all allowed mutable fields."),
          ...keyBodyShape,
          ...commonQueryShape,
        })
        .strict(),
      run: (input, client) => {
        const { name, updateMask, displayName, restrictions, annotations, ...rest } = input;
        const body: V2Key = {};
        if (displayName !== undefined) body.displayName = displayName;
        if (restrictions !== undefined) body.restrictions = restrictions;
        if (annotations !== undefined) body.annotations = annotations;
        return client.patchKey(name, body, { ...splitQuery(rest), updateMask });
      },
    }),
    defineTool({
      name: "getKeyString",
      description: "Get the encrypted key string for an API key.",
      method: "GET",
      path: "/v2/{name}/keyString",
      operationId: "apikeys.projects.locations.keys.getKeyString",
      inputSchema: z.object({ ...nameShape, ...commonQueryShape }).strict(),
      run: (input, client) => {
        const { name, ...rest } = input;
        return client.getKeyString(name, splitQuery(rest));
      },
    }),
    defineTool({
      name: "undeleteKey",
      description: "Undelete an API key that was deleted within the last 30 days.",
      method: "POST",
      path: "/v2/{name}:undelete",
      operationId: "apikeys.projects.locations.keys.undelete",
      inputSchema: z
        .object({
          ...nameShape,
          ...commonQueryShape,
        })
        .strict(),
      run: (input, client) => {
        const { name, ...rest } = input;
        return client.undeleteKey(name, {}, splitQuery(rest));
      },
    }),
    defineTool({
      name: "listKeys",
      description: "List the API keys owned by a project. Key strings are not included in the response.",
      method: "GET",
      path: "/v2/{parent}/keys",
      operationId: "apikeys.projects.locations.keys.list",
      inputSchema: z
        .object({
          parent: z
            .string()
            .min(1)
            .describe("Project that owns the keys, for example projects/123/locations/global."),
          pageSize: z.number().int().min(1).optional().describe("Maximum number of results to return at a time."),
          pageToken: z.string().optional().describe("Token requesting a specific page of results."),
          showDeleted: z
            .boolean()
            .optional()
            .describe("Whether keys deleted in the past 30 days should also be returned."),
          ...commonQueryShape,
        })
        .strict(),
      run: (input, client) => {
        const { parent, pageSize, pageToken, showDeleted, ...rest } = input;
        return client.listKeys(parent, {
          ...splitQuery(rest),
          pageSize,
          pageToken,
          showDeleted,
        });
      },
    }),
    defineTool({
      name: "createKey",
      description: "Create a new API key inside a project. Key is a global resource, so location is always global.",
      method: "POST",
      path: "/v2/{parent}/keys",
      operationId: "apikeys.projects.locations.keys.create",
      inputSchema: z
        .object({
          parent: z
            .string()
            .min(1)
            .describe("Project in which the API key is created, for example projects/123/locations/global."),
          keyId: z
            .string()
            .regex(/^[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/)
            .optional()
            .describe("Optional user specified key id, becomes the final component of the key resource name."),
          ...keyBodyShape,
          ...commonQueryShape,
        })
        .strict(),
      run: (input, client) => {
        const { parent, keyId, displayName, restrictions, annotations, ...rest } = input;
        const body: V2Key = {};
        if (displayName !== undefined) body.displayName = displayName;
        if (restrictions !== undefined) body.restrictions = restrictions;
        if (annotations !== undefined) body.annotations = annotations;
        return client.createKey(parent, body, { ...splitQuery(rest), keyId });
      },
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
