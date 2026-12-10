/**
 * Semantic MCP (Model Context Protocol) server surface for the Google People API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link PeopleClient}.
 */
import { z } from "zod";
import { PeopleClient } from "./client";

/** A single MCP tool exposing one People API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PeopleClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PeopleClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: PeopleClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** A hierarchical Google resource name such as `people/me` or `contactGroups/12`. */
const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Google resource name, for example `people/me` or `contactGroups/123`");

/** A comma separated Google field mask. */
const fieldMask = z.string().describe("Comma separated Google field mask");

/** Source type mask used by read operations. */
const sourceType = z
  .enum([
    "READ_SOURCE_TYPE_UNSPECIFIED",
    "READ_SOURCE_TYPE_PROFILE",
    "READ_SOURCE_TYPE_CONTACT",
    "READ_SOURCE_TYPE_DOMAIN_CONTACT",
  ])
  .describe("Source type to read from");

/** Directory source type mask. */
const directorySourceType = z
  .enum([
    "DIRECTORY_SOURCE_TYPE_UNSPECIFIED",
    "DIRECTORY_SOURCE_TYPE_DOMAIN_CONTACT",
    "DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE",
  ])
  .describe("Directory source type to read from");

/** Directory merge source type mask. */
const mergeSourceType = z
  .enum(["DIRECTORY_MERGE_SOURCE_TYPE_UNSPECIFIED", "DIRECTORY_MERGE_SOURCE_TYPE_CONTACT"])
  .describe("Additional directory data to merge");

/** The common Google discovery query parameter set shared by every operation. */
const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().optional().describe("Opaque quota identifier for the caller"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  upload_protocol: z.string().optional().describe("Upload protocol for media"),
};

/** Field metadata mirroring `FieldMetadata`. */
const fieldMetadataSchema = z
  .object({
    primary: z.boolean().optional(),
    sourcePrimary: z.boolean().optional(),
    verified: z.boolean().optional(),
  })
  .passthrough();

/** A name entry of a person. */
const nameSchema = z
  .object({
    givenName: z.string().optional(),
    familyName: z.string().optional(),
    middleName: z.string().optional(),
    honorificPrefix: z.string().optional(),
    honorificSuffix: z.string().optional(),
    unstructuredName: z.string().optional(),
    metadata: fieldMetadataSchema.optional(),
  })
  .passthrough();

/** An email address entry of a person. */
const emailAddressSchema = z
  .object({
    value: z.string().optional(),
    type: z.string().optional(),
    displayName: z.string().optional(),
    metadata: fieldMetadataSchema.optional(),
  })
  .passthrough();

/** A phone number entry of a person. */
const phoneNumberSchema = z
  .object({
    value: z.string().optional(),
    type: z.string().optional(),
    canonicalForm: z.string().optional(),
    metadata: fieldMetadataSchema.optional(),
  })
  .passthrough();

/** A group membership of a person. */
const membershipSchema = z
  .object({
    contactGroupMembership: z
      .object({
        contactGroupId: z.string().optional(),
        contactGroupResourceName: z.string().optional(),
      })
      .passthrough()
      .optional(),
    metadata: fieldMetadataSchema.optional(),
  })
  .passthrough();

/** The `Person` resource accepted as a request body by mutate operations. */
const personSchema = z
  .object({
    resourceName: z.string().optional().describe("Server assigned resource name, for example `people/123`"),
    etag: z.string().optional().describe("HTTP entity tag of the resource"),
    names: z.array(nameSchema).optional(),
    emailAddresses: z.array(emailAddressSchema).optional(),
    phoneNumbers: z.array(phoneNumberSchema).optional(),
    memberships: z.array(membershipSchema).optional(),
    biographies: z
      .array(z.object({ value: z.string().optional(), contentType: z.string().optional() }).passthrough())
      .optional(),
    birthdays: z.array(z.object({ text: z.string().optional() }).passthrough()).optional(),
    organizations: z
      .array(z.object({ name: z.string().optional(), title: z.string().optional() }).passthrough())
      .optional(),
    urls: z.array(z.object({ value: z.string().optional(), type: z.string().optional() }).passthrough()).optional(),
  })
  .passthrough()
  .describe("A Google People `Person` resource");

/** The `ContactGroup` resource. */
const contactGroupSchema = z
  .object({
    resourceName: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional().describe("The contact group name, unique per user"),
    groupType: z.enum(["GROUP_TYPE_UNSPECIFIED", "USER_CONTACT_GROUP", "SYSTEM_CONTACT_GROUP"]).optional(),
    clientData: z
      .array(z.object({ key: z.string().optional(), value: z.string().optional() }).passthrough())
      .optional(),
  })
  .passthrough()
  .describe("A Google People `ContactGroup` resource");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "contact_groups_list",
    description: "Lists all contact groups owned by the authenticated user (members are not populated).",
    method: "GET",
    path: "/v1/contactGroups",
    inputSchema: z
      .object({
        ...commonQuery,
        groupFields: fieldMask.optional(),
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().optional(),
        syncToken: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.contactGroupsList(input),
  }),
  defineTool({
    name: "contact_groups_create",
    description: "Creates a new contact group owned by the authenticated user; duplicate names return HTTP 409.",
    method: "POST",
    path: "/v1/contactGroups",
    inputSchema: z
      .object({
        ...commonQuery,
        body: z
          .object({ contactGroup: contactGroupSchema, readGroupFields: fieldMask.optional() })
          .strict()
          .describe("CreateContactGroupRequest"),
      })
      .strict(),
    handler: ({ body, ...rest }, client) => client.contactGroupsCreate(body, rest),
  }),
  defineTool({
    name: "contact_groups_batch_get",
    description: "Gets a list of contact groups by resource name (maximum of 200 names).",
    method: "GET",
    path: "/v1/contactGroups:batchGet",
    inputSchema: z
      .object({
        ...commonQuery,
        groupFields: fieldMask.optional(),
        maxMembers: z.number().int().min(0).optional(),
        resourceNames: z.array(z.string()).max(200).optional(),
      })
      .strict(),
    handler: (input, client) => client.contactGroupsBatchGet(input),
  }),
  defineTool({
    name: "other_contacts_list",
    description: "Lists the user's \"Other contacts\" with optional sync-token based incremental sync.",
    method: "GET",
    path: "/v1/otherContacts",
    inputSchema: z
      .object({
        ...commonQuery,
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().optional(),
        readMask: fieldMask.optional(),
        requestSyncToken: z.boolean().optional(),
        sources: z.array(sourceType).optional(),
        syncToken: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.otherContactsList(input),
  }),
  defineTool({
    name: "other_contacts_search",
    description: "Searches the user's other contacts by names, email addresses and phone numbers.",
    method: "GET",
    path: "/v1/otherContacts:search",
    inputSchema: z
      .object({
        ...commonQuery,
        pageSize: z.number().int().min(0).optional(),
        query: z.string().optional(),
        readMask: fieldMask.optional(),
      })
      .strict(),
    handler: (input, client) => client.otherContactsSearch(input),
  }),
  defineTool({
    name: "people_batch_create_contacts",
    description: "Creates a batch of new contacts and returns a PersonResponse per created contact.",
    method: "POST",
    path: "/v1/people:batchCreateContacts",
    inputSchema: z
      .object({
        ...commonQuery,
        body: z
          .object({
            contacts: z.array(z.object({ contactPerson: personSchema.optional() }).passthrough()).max(200).optional(),
            readMask: fieldMask.optional(),
            sources: z.array(sourceType).optional(),
          })
          .strict()
          .describe("BatchCreateContactsRequest"),
      })
      .strict(),
    handler: ({ body, ...rest }, client) => client.peopleBatchCreateContacts(body, rest),
  }),
  defineTool({
    name: "people_batch_delete_contacts",
    description: "Deletes a batch of contacts by resource name (up to 500 names).",
    method: "POST",
    path: "/v1/people:batchDeleteContacts",
    inputSchema: z
      .object({
        ...commonQuery,
        body: z
          .object({ resourceNames: z.array(z.string()).max(500).optional() })
          .strict()
          .describe("BatchDeleteContactsRequest"),
      })
      .strict(),
    handler: ({ body, ...rest }, client) => client.peopleBatchDeleteContacts(body, rest),
  }),
  defineTool({
    name: "people_batch_get",
    description: "Gets information about a list of specific people by resource name (maximum of 200).",
    method: "GET",
    path: "/v1/people:batchGet",
    inputSchema: z
      .object({
        ...commonQuery,
        personFields: fieldMask.optional(),
        "requestMask.includeField": fieldMask.optional(),
        resourceNames: z.array(z.string()).max(200).optional(),
        sources: z.array(sourceType).optional(),
      })
      .strict(),
    handler: (input, client) => client.peopleBatchGet(input),
  }),
  defineTool({
    name: "people_batch_update_contacts",
    description: "Updates a batch of contacts and returns a map of resource names to PersonResponses.",
    method: "POST",
    path: "/v1/people:batchUpdateContacts",
    inputSchema: z
      .object({
        ...commonQuery,
        body: z
          .object({
            contacts: z.record(z.string(), personSchema).optional(),
            readMask: fieldMask.optional(),
            sources: z.array(sourceType).optional(),
            updateMask: fieldMask.optional(),
          })
          .strict()
          .describe("BatchUpdateContactsRequest"),
      })
      .strict(),
    handler: ({ body, ...rest }, client) => client.peopleBatchUpdateContacts(body, rest),
  }),
  defineTool({
    name: "people_create_contact",
    description: "Creates a new contact and returns the created person resource.",
    method: "POST",
    path: "/v1/people:createContact",
    inputSchema: z
      .object({
        ...commonQuery,
        personFields: fieldMask.optional(),
        sources: z.array(sourceType).optional(),
        body: personSchema,
      })
      .strict(),
    handler: ({ body, ...rest }, client) => client.peopleCreateContact(body, rest),
  }),
  defineTool({
    name: "people_list_directory_people",
    description: "Lists domain profiles and domain contacts in the authenticated user's directory.",
    method: "GET",
    path: "/v1/people:listDirectoryPeople",
    inputSchema: z
      .object({
        ...commonQuery,
        mergeSources: z.array(mergeSourceType).optional(),
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().optional(),
        readMask: fieldMask.optional(),
        requestSyncToken: z.boolean().optional(),
        sources: z.array(directorySourceType).optional(),
        syncToken: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.peopleListDirectoryPeople(input),
  }),
  defineTool({
    name: "people_search_contacts",
    description: "Searches the user's contacts by names, nicknames, emails, phone numbers and organizations.",
    method: "GET",
    path: "/v1/people:searchContacts",
    inputSchema: z
      .object({
        ...commonQuery,
        pageSize: z.number().int().min(0).optional(),
        query: z.string().optional(),
        readMask: fieldMask.optional(),
        sources: z.array(sourceType).optional(),
      })
      .strict(),
    handler: (input, client) => client.peopleSearchContacts(input),
  }),
  defineTool({
    name: "people_search_directory_people",
    description: "Searches the user's domain directory profiles and contacts with a prefix query.",
    method: "GET",
    path: "/v1/people:searchDirectoryPeople",
    inputSchema: z
      .object({
        ...commonQuery,
        mergeSources: z.array(mergeSourceType).optional(),
        pageSize: z.number().int().min(1).max(500).optional(),
        pageToken: z.string().optional(),
        query: z.string().optional(),
        readMask: fieldMask.optional(),
        sources: z.array(directorySourceType).optional(),
      })
      .strict(),
    handler: (input, client) => client.peopleSearchDirectoryPeople(input),
  }),
  defineTool({
    name: "contact_groups_delete",
    description: "Deletes an existing contact group, optionally deleting its contacts too.",
    method: "DELETE",
    path: "/v1/{resourceName}",
    inputSchema: z.object({ ...commonQuery, resourceName, deleteContacts: z.boolean().optional() }).strict(),
    handler: ({ resourceName: name, ...rest }, client) => client.contactGroupsDelete(name, rest),
  }),
  defineTool({
    name: "people_get",
    description: "Gets a person by resource name; use `people/me` for the authenticated user.",
    method: "GET",
    path: "/v1/{resourceName}",
    inputSchema: z
      .object({
        ...commonQuery,
        resourceName,
        personFields: fieldMask.optional(),
        "requestMask.includeField": fieldMask.optional(),
        sources: z.array(sourceType).optional(),
      })
      .strict(),
    handler: ({ resourceName: name, ...rest }, client) => client.peopleGet(name, rest),
  }),
  defineTool({
    name: "contact_groups_update",
    description: "Updates the name of an existing contact group owned by the authenticated user.",
    method: "PUT",
    path: "/v1/{resourceName}",
    inputSchema: z
      .object({
        ...commonQuery,
        resourceName,
        body: z
          .object({
            contactGroup: contactGroupSchema,
            readGroupFields: fieldMask.optional(),
            updateGroupFields: fieldMask.optional(),
          })
          .strict()
          .describe("UpdateContactGroupRequest"),
      })
      .strict(),
    handler: ({ resourceName: name, body, ...rest }, client) => client.contactGroupsUpdate(name, body, rest),
  }),
  defineTool({
    name: "people_connections_list",
    description: "Lists the authenticated user's contacts; only `people/me` is a valid resource name.",
    method: "GET",
    path: "/v1/{resourceName}/connections",
    inputSchema: z
      .object({
        ...commonQuery,
        resourceName,
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().optional(),
        personFields: fieldMask.optional(),
        "requestMask.includeField": fieldMask.optional(),
        requestSyncToken: z.boolean().optional(),
        sortOrder: z
          .enum(["LAST_MODIFIED_ASCENDING", "LAST_MODIFIED_DESCENDING", "FIRST_NAME_ASCENDING", "LAST_NAME_ASCENDING"])
          .optional(),
        sources: z.array(sourceType).optional(),
        syncToken: z.string().optional(),
      })
      .strict(),
    handler: ({ resourceName: name, ...rest }, client) => client.peopleConnectionsList(name, rest),
  }),
  defineTool({
    name: "contact_groups_members_modify",
    description: "Adds or removes members of a contact group (up to 1000 names per call).",
    method: "POST",
    path: "/v1/{resourceName}/members:modify",
    inputSchema: z
      .object({
        ...commonQuery,
        resourceName,
        body: z
          .object({
            resourceNamesToAdd: z.array(z.string()).optional(),
            resourceNamesToRemove: z.array(z.string()).optional(),
          })
          .strict()
          .describe("ModifyContactGroupMembersRequest"),
      })
      .strict(),
    handler: ({ resourceName: name, body, ...rest }, client) => client.contactGroupsMembersModify(name, body, rest),
  }),
  defineTool({
    name: "other_contacts_copy_to_my_contacts_group",
    description: "Copies an \"Other contact\" into a new contact in the user's \"myContacts\" group.",
    method: "POST",
    path: "/v1/{resourceName}:copyOtherContactToMyContactsGroup",
    inputSchema: z
      .object({
        ...commonQuery,
        resourceName,
        body: z
          .object({
            copyMask: fieldMask.optional(),
            readMask: fieldMask.optional(),
            sources: z.array(sourceType).optional(),
          })
          .strict()
          .describe("CopyOtherContactToMyContactsGroupRequest"),
      })
      .strict(),
    handler: ({ resourceName: name, body, ...rest }, client) =>
      client.otherContactsCopyOtherContactToMyContactsGroup(name, body, rest),
  }),
  defineTool({
    name: "people_delete_contact",
    description: "Deletes a contact person; non-contact data is preserved.",
    method: "DELETE",
    path: "/v1/{resourceName}:deleteContact",
    inputSchema: z.object({ ...commonQuery, resourceName }).strict(),
    handler: ({ resourceName: name, ...rest }, client) => client.peopleDeleteContact(name, rest),
  }),
  defineTool({
    name: "people_delete_contact_photo",
    description: "Deletes a contact's photo, optionally returning the post-mutate person.",
    method: "DELETE",
    path: "/v1/{resourceName}:deleteContactPhoto",
    inputSchema: z
      .object({ ...commonQuery, resourceName, personFields: fieldMask.optional(), sources: z.array(sourceType).optional() })
      .strict(),
    handler: ({ resourceName: name, ...rest }, client) => client.peopleDeleteContactPhoto(name, rest),
  }),
  defineTool({
    name: "people_update_contact",
    description: "Updates contact data for an existing person, replacing every field in the update mask.",
    method: "PATCH",
    path: "/v1/{resourceName}:updateContact",
    inputSchema: z
      .object({
        ...commonQuery,
        resourceName,
        personFields: fieldMask.optional(),
        sources: z.array(sourceType).optional(),
        updatePersonFields: fieldMask.optional(),
        body: personSchema,
      })
      .strict(),
    handler: ({ resourceName: name, body, ...rest }, client) => client.peopleUpdateContact(name, body, rest),
  }),
  defineTool({
    name: "people_update_contact_photo",
    description: "Updates a contact's photo from raw JPEG or PNG bytes.",
    method: "PATCH",
    path: "/v1/{resourceName}:updateContactPhoto",
    inputSchema: z
      .object({
        ...commonQuery,
        resourceName,
        body: z
          .object({
            personFields: fieldMask.optional(),
            photoBytes: z.string().min(1).describe("Base64 encoded raw photo bytes"),
            sources: z.array(sourceType).optional(),
          })
          .strict()
          .describe("UpdateContactPhotoRequest"),
      })
      .strict(),
    handler: ({ resourceName: name, body, ...rest }, client) => client.peopleUpdateContactPhoto(name, body, rest),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: PeopleClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
