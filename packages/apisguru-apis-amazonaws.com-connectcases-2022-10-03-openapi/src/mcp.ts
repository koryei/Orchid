/**
 * Semantic MCP server for the Amazon Connect Cases API (2022-10-03).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ConnectCasesClient,
  type Arn,
  type BatchGetFieldRequest,
  type CaseId,
  type CreateCaseRequest,
  type CreateDomainRequest,
  type CreateFieldRequest,
  type CreateLayoutRequest,
  type CreateRelatedItemRequest,
  type CreateTemplateRequest,
  type DomainId,
  type FieldId,
  type FieldOption,
  type GetCaseRequest,
  type JsonObject,
  type LayoutId,
  type ListCasesForContactRequest,
  type SearchCasesRequest,
  type SearchRelatedItemsRequest,
  type TagKey,
  type TagResourceRequest,
  type TemplateId,
  type TemplateStatus,
  type UpdateCaseRequest,
  type UpdateFieldRequest,
  type UpdateLayoutRequest,
  type UpdateTemplateRequest,
} from "./client";

const domainIdSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("The unique identifier of the Cases domain.");

const fieldIdSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("The unique identifier of a field.");

const caseIdSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("A unique identifier of the case.");

const layoutIdSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("The unique identifier of the layout.");

const templateIdSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("A unique identifier of a template.");

const arnSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("The Amazon Resource Name (ARN) of the resource.");

const nextTokenSchema = z
  .string()
  .min(0)
  .max(9000)
  .describe("The token for the next set of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The maximum number of results to return per page.");

const tagMapSchema = z
  .record(z.string())
  .describe("A map of key-value pairs that represent tags on a resource.");

const fieldIdentifierSchema = z
  .object({ id: fieldIdSchema })
  .describe("Object for unique identifier of a field.");

const fieldValueUnionSchema = z
  .object({
    booleanValue: z.boolean().describe("Boolean value type.").optional(),
    doubleValue: z.number().describe("Double number value type.").optional(),
    emptyValue: z.object({}).describe("An empty value.").optional(),
    stringValue: z.string().min(0).max(500).describe("String value type.").optional(),
  })
  .describe("Object to store union of field values.");

const fieldValueSchema = z
  .object({ id: fieldIdSchema, value: fieldValueUnionSchema })
  .describe("Object for case field values.");

const fieldOptionSchema = z
  .object({
    active: z.boolean().describe("Whether the field option is active (displayed) or inactive."),
    name: z
      .string()
      .min(1)
      .max(100)
      .describe("Field option name, at most 100 characters, no trailing spaces."),
    value: z
      .string()
      .min(1)
      .max(100)
      .describe("Field option value, at most 100 characters, alphanumeric with hyphens."),
  })
  .describe("Object for field options information.");

const requiredFieldSchema = z
  .object({ fieldId: fieldIdSchema })
  .describe("List of fields that must have a value provided to create a case.");

const layoutConfigurationSchema = z
  .object({ defaultLayout: layoutIdSchema.optional() })
  .describe("Object to store configuration of layouts associated to the template.");

const layoutContentSchema = z
  .object({
    basic: z
      .object({
        moreInfo: z.object({}).describe("Sections in the More Info tab.").optional(),
        topPanel: z.object({}).describe("Sections in the top panel.").optional(),
      })
      .describe("Content specific to BasicLayout type.")
      .optional(),
  })
  .describe("Object to store union of different versions of layout content.");

const templateStatusSchema = z
  .enum(["Active", "Inactive"])
  .describe("The status of the template.");

const fieldTypeSchema = z
  .enum(["Text", "Number", "Boolean", "DateTime", "SingleSelect", "Url"])
  .describe("Defines the data type and default display of the field.");

const sortSchema = z
  .object({
    fieldId: fieldIdSchema,
    sortOrder: z.enum(["Asc", "Desc"]).describe("Sort order applied to the field."),
  })
  .describe("A structured set of sort terms.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ConnectCasesClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<JsonObject>;
  readonly handler: (input: unknown, client?: ConnectCasesClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodType<JsonObject>> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ConnectCasesClient) => Promise<unknown>;
}

let sharedClient: ConnectCasesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ConnectCasesClient {
  if (sharedClient === null) {
    sharedClient = new ConnectCasesClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodType<JsonObject>>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ConnectCasesClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const domainsPath = "/domains/{domainId}";
const fieldsPath = `${domainsPath}/fields`;
const fieldPath = `${fieldsPath}/{fieldId}`;
const casesPath = `${domainsPath}/cases`;
const casePath = `${casesPath}/{caseId}`;
const layoutsPath = `${domainsPath}/layouts`;
const layoutPath = `${layoutsPath}/{layoutId}`;
const templatesPath = `${domainsPath}/templates`;
const templatePath = `${templatesPath}/{templateId}`;
const tagsPath = "/tags/{arn}";

const paginationShape = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchGetField",
    description: "Returns the description for the list of fields in the request parameters.",
    method: "POST",
    path: `${domainsPath}/fields-batch`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      fields: z
        .array(fieldIdentifierSchema)
        .min(1)
        .max(50)
        .describe("A list of unique field identifiers, 1 to 50 entries."),
    }),
    handler: (input, client) => {
      const body: BatchGetFieldRequest = { fields: input.fields };
      return client.batchGetField(input.domainId as DomainId, body);
    },
  }),
  defineTool({
    name: "BatchPutFieldOptions",
    description:
      "Creates and updates a set of field options for a single select field in a Cases domain.",
    method: "PUT",
    path: `${fieldPath}/options`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      fieldId: fieldIdSchema,
      options: z
        .array(fieldOptionSchema)
        .min(0)
        .max(50)
        .describe("A list of FieldOption objects, at most 50 entries."),
    }),
    handler: (input, client) =>
      client.batchPutFieldOptions(input.domainId as DomainId, input.fieldId as FieldId, {
        options: input.options as FieldOption[],
      }),
  }),
  defineTool({
    name: "CreateCase",
    description: "Creates a case in the specified Cases domain.",
    method: "POST",
    path: casesPath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      clientToken: z
        .string()
        .min(0)
        .max(64)
        .describe("A unique, case-sensitive identifier used for idempotency.")
        .optional(),
      fields: z
        .array(fieldValueSchema)
        .min(0)
        .max(100)
        .describe("An array of objects with field ID and value union data."),
      templateId: templateIdSchema,
    }),
    handler: (input, client) => {
      const body: CreateCaseRequest = { fields: input.fields, templateId: input.templateId };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      return client.createCase(input.domainId as DomainId, body);
    },
  }),
  defineTool({
    name: "CreateDomain",
    description: "Creates a domain, which is a container for all case data.",
    method: "POST",
    path: "/domains",
    inputSchema: z.object({
      name: z
        .string()
        .min(1)
        .max(100)
        .describe("The name for your Cases domain; must be unique for your account."),
    }),
    handler: (input, client) => {
      const body: CreateDomainRequest = { name: input.name };
      return client.createDomain(body);
    },
  }),
  defineTool({
    name: "CreateField",
    description: "Creates a field in the Cases domain, defining what data can be captured.",
    method: "POST",
    path: fieldsPath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      description: z.string().min(0).max(255).describe("The description of the field.").optional(),
      name: z.string().min(1).max(100).describe("The name of the field."),
      type: fieldTypeSchema,
    }),
    handler: (input, client) => {
      const body: CreateFieldRequest = { name: input.name, type: input.type };
      if (input.description !== undefined) {
        body.description = input.description;
      }
      return client.createField(input.domainId as DomainId, body);
    },
  }),
  defineTool({
    name: "CreateLayout",
    description: "Creates a layout in the Cases domain, configuring fields for the UI.",
    method: "POST",
    path: layoutsPath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      content: layoutContentSchema,
      name: z.string().min(1).max(100).describe("The name of the layout; unique per domain."),
    }),
    handler: (input, client) => {
      const body: CreateLayoutRequest = { content: input.content, name: input.name };
      return client.createLayout(input.domainId as DomainId, body);
    },
  }),
  defineTool({
    name: "CreateRelatedItem",
    description: "Creates a related item (comment, task or contact) and associates it with a case.",
    method: "POST",
    path: `${casePath}/related-items/`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      caseId: caseIdSchema,
      content: z
        .object({
          comment: z
            .object({
              body: z.string().min(1).max(1000).describe("Text in the body of a comment."),
              contentType: z
                .enum(["Text/Plain"])
                .describe("Type of the text in the box of a comment."),
            })
            .describe("Represents the content of a comment.")
            .optional(),
          contact: z
            .object({ contactArn: arnSchema })
            .describe("Object representing a contact in Amazon Connect.")
            .optional(),
        })
        .describe("Represents the content of a related item to be created."),
      type: z.enum(["Contact", "Comment"]).describe("The type of a related item."),
    }),
    handler: (input, client) => {
      const body: CreateRelatedItemRequest = {
        content: input.content,
        type: input.type,
      };
      return client.createRelatedItem(
        input.domainId as DomainId,
        input.caseId as CaseId,
        body
      );
    },
  }),
  defineTool({
    name: "CreateTemplate",
    description: "Creates a template defining the case object model in a Cases domain.",
    method: "POST",
    path: templatesPath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      description: z
        .string()
        .min(0)
        .max(255)
        .describe("A brief description of the template.")
        .optional(),
      layoutConfiguration: layoutConfigurationSchema.optional(),
      name: z.string().min(1).max(100).describe("A name for the template; unique per domain."),
      requiredFields: z
        .array(requiredFieldSchema)
        .min(0)
        .max(100)
        .describe("Fields that must contain a value to create a case with this template.")
        .optional(),
      status: templateStatusSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateTemplateRequest = { name: input.name };
      if (input.description !== undefined) {
        body.description = input.description;
      }
      if (input.layoutConfiguration !== undefined) {
        body.layoutConfiguration = input.layoutConfiguration;
      }
      if (input.requiredFields !== undefined) {
        body.requiredFields = input.requiredFields;
      }
      if (input.status !== undefined) {
        body.status = input.status;
      }
      return client.createTemplate(input.domainId as DomainId, body);
    },
  }),
  defineTool({
    name: "DeleteDomain",
    description: "Deletes a Cases domain.",
    method: "DELETE",
    path: domainsPath,
    inputSchema: z.object({ domainId: domainIdSchema }),
    handler: (input, client) => client.deleteDomain(input.domainId as DomainId),
  }),
  defineTool({
    name: "GetDomain",
    description: "Returns information about a specific domain if it exists.",
    method: "POST",
    path: domainsPath,
    inputSchema: z.object({ domainId: domainIdSchema }),
    handler: (input, client) => client.getDomain(input.domainId as DomainId),
  }),
  defineTool({
    name: "GetCase",
    description: "Returns information about a specific case if it exists.",
    method: "POST",
    path: casePath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      caseId: caseIdSchema,
      fields: z
        .array(fieldIdentifierSchema)
        .min(1)
        .max(100)
        .describe("A list of unique field identifiers, 1 to 100 entries."),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: GetCaseRequest = { fields: input.fields };
      if (input.nextToken !== undefined) {
        body.nextToken = input.nextToken;
      }
      return client.getCase(input.domainId as DomainId, input.caseId as CaseId, body);
    },
  }),
  defineTool({
    name: "UpdateCase",
    description: "Updates the values of fields on a case.",
    method: "PUT",
    path: casePath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      caseId: caseIdSchema,
      fields: z
        .array(fieldValueSchema)
        .min(0)
        .max(100)
        .describe("An array of objects with field id and value union data."),
    }),
    handler: (input, client) => {
      const body: UpdateCaseRequest = { fields: input.fields };
      return client.updateCase(input.domainId as DomainId, input.caseId as CaseId, body);
    },
  }),
  defineTool({
    name: "GetCaseEventConfiguration",
    description: "Returns the case event publishing configuration.",
    method: "POST",
    path: `${domainsPath}/case-event-configuration`,
    inputSchema: z.object({ domainId: domainIdSchema }),
    handler: (input, client) => client.getCaseEventConfiguration(input.domainId as DomainId),
  }),
  defineTool({
    name: "PutCaseEventConfiguration",
    description: "API for adding case event publishing configuration.",
    method: "PUT",
    path: `${domainsPath}/case-event-configuration`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      eventBridge: z
        .object({
          enabled: z.boolean().describe("Whether to broadcast case event data."),
          includedData: z
            .object({
              caseData: z
                .object({
                  fields: z
                    .array(fieldIdentifierSchema)
                    .min(0)
                    .max(50)
                    .describe("List of field identifiers."),
                })
                .describe("Details of what case data is published.")
                .optional(),
              relatedItemData: z
                .object({
                  includeContent: z
                    .boolean()
                    .describe("Whether related item content is published."),
                })
                .describe("Details of what related item data is published.")
                .optional(),
            })
            .describe("Details of what case and related item data is published.")
            .optional(),
        })
        .describe("Configuration to enable EventBridge case event delivery."),
    }),
    handler: (input, client) =>
      client.putCaseEventConfiguration(input.domainId as DomainId, {
        eventBridge: input.eventBridge,
      }),
  }),
  defineTool({
    name: "GetLayout",
    description: "Returns the details for the requested layout.",
    method: "POST",
    path: layoutPath,
    inputSchema: z.object({ domainId: domainIdSchema, layoutId: layoutIdSchema }),
    handler: (input, client) =>
      client.getLayout(input.domainId as DomainId, input.layoutId as LayoutId),
  }),
  defineTool({
    name: "UpdateLayout",
    description: "Updates the attributes of an existing layout.",
    method: "PUT",
    path: layoutPath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      layoutId: layoutIdSchema,
      content: layoutContentSchema.optional(),
      name: z.string().min(1).max(100).describe("The name of the layout; unique per domain.").optional(),
    }),
    handler: (input, client) => {
      const body: UpdateLayoutRequest = {};
      if (input.content !== undefined) {
        body.content = input.content;
      }
      if (input.name !== undefined) {
        body.name = input.name;
      }
      return client.updateLayout(input.domainId as DomainId, input.layoutId as LayoutId, body);
    },
  }),
  defineTool({
    name: "GetTemplate",
    description: "Returns the details for the requested template.",
    method: "POST",
    path: templatePath,
    inputSchema: z.object({ domainId: domainIdSchema, templateId: templateIdSchema }),
    handler: (input, client) =>
      client.getTemplate(input.domainId as DomainId, input.templateId as TemplateId),
  }),
  defineTool({
    name: "UpdateTemplate",
    description: "Updates the attributes of an existing template.",
    method: "PUT",
    path: templatePath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      templateId: templateIdSchema,
      description: z
        .string()
        .min(0)
        .max(255)
        .describe("A brief description of the template.")
        .optional(),
      layoutConfiguration: layoutConfigurationSchema.optional(),
      name: z.string().min(1).max(100).describe("The name of the template; unique per domain.").optional(),
      requiredFields: z
        .array(requiredFieldSchema)
        .min(0)
        .max(100)
        .describe("Fields that must contain a value to create a case with this template.")
        .optional(),
      status: templateStatusSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateTemplateRequest = {};
      if (input.description !== undefined) {
        body.description = input.description;
      }
      if (input.layoutConfiguration !== undefined) {
        body.layoutConfiguration = input.layoutConfiguration;
      }
      if (input.name !== undefined) {
        body.name = input.name;
      }
      if (input.requiredFields !== undefined) {
        body.requiredFields = input.requiredFields;
      }
      if (input.status !== undefined) {
        body.status = input.status;
      }
      return client.updateTemplate(
        input.domainId as DomainId,
        input.templateId as TemplateId,
        body
      );
    },
  }),
  defineTool({
    name: "ListCasesForContact",
    description: "Lists cases for a given contact.",
    method: "POST",
    path: `${domainsPath}/list-cases-for-contact`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      contactArn: z
        .string()
        .min(1)
        .max(500)
        .describe("A unique identifier of a contact in Amazon Connect."),
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(10)
        .describe("The maximum number of results to return per page.")
        .optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ListCasesForContactRequest = { contactArn: input.contactArn };
      if (input.maxResults !== undefined) {
        body.maxResults = input.maxResults;
      }
      if (input.nextToken !== undefined) {
        body.nextToken = input.nextToken;
      }
      return client.listCasesForContact(input.domainId as DomainId, body);
    },
  }),
  defineTool({
    name: "ListDomains",
    description: "Lists all cases domains in the Amazon Web Services account.",
    method: "POST",
    path: "/domains-list",
    inputSchema: z.object({
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(10)
        .describe("The maximum number of results to return per page.")
        .optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listDomains(input),
  }),
  defineTool({
    name: "ListFieldOptions",
    description: "Lists all of the field options for a field identifier in the domain.",
    method: "POST",
    path: `${fieldPath}/options-list`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      fieldId: fieldIdSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      values: z
        .array(z.string().min(0).max(100))
        .min(0)
        .max(1)
        .describe("A list of FieldOption values to filter on, at most 1 entry.")
        .optional(),
    }),
    handler: (input, client) =>
      client.listFieldOptions(input.domainId as DomainId, input.fieldId as FieldId, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        values: input.values,
      }),
  }),
  defineTool({
    name: "ListFields",
    description: "Lists all fields in a Cases domain.",
    method: "POST",
    path: `${domainsPath}/fields-list`,
    inputSchema: z.object({ domainId: domainIdSchema, ...paginationShape }),
    handler: (input, client) =>
      client.listFields(input.domainId as DomainId, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "ListLayouts",
    description: "Lists all layouts in the given cases domain.",
    method: "POST",
    path: `${domainsPath}/layouts-list`,
    inputSchema: z.object({ domainId: domainIdSchema, ...paginationShape }),
    handler: (input, client) =>
      client.listLayouts(input.domainId as DomainId, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists tags for a resource.",
    method: "GET",
    path: tagsPath,
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.arn as Arn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a resource.",
    method: "POST",
    path: tagsPath,
    inputSchema: z.object({ arn: arnSchema, tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.arn as Arn, body);
    },
  }),
  defineTool({
    name: "ListTemplates",
    description: "Lists all of the templates in a Cases domain.",
    method: "POST",
    path: `${domainsPath}/templates-list`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      status: z
        .array(templateStatusSchema)
        .min(1)
        .max(2)
        .describe("A list of status values to filter on, 1 to 2 entries.")
        .optional(),
    }),
    handler: (input, client) =>
      client.listTemplates(input.domainId as DomainId, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        status: input.status as TemplateStatus[] | undefined,
      }),
  }),
  defineTool({
    name: "SearchCases",
    description: "Searches for cases within their associated Cases domain.",
    method: "POST",
    path: `${domainsPath}/cases-search`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      fields: z
        .array(fieldIdentifierSchema)
        .min(0)
        .max(10)
        .describe("The list of field identifiers to be returned in the response.")
        .optional(),
      filter: z
        .object({
          andAll: z.array(z.object({})).min(0).max(10).describe('Provides "and all" filtering.').optional(),
          field: z.object({}).describe("A list of fields to filter on.").optional(),
          not: z.object({}).describe("Negated case filter.").optional(),
          orAll: z.array(z.object({})).min(0).max(10).describe('Provides "or all" filtering.').optional(),
        })
        .describe("A filter for cases. Only one value can be provided.")
        .optional(),
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(25)
        .describe("The maximum number of cases to return.")
        .optional(),
      nextToken: nextTokenSchema.optional(),
      searchTerm: z
        .string()
        .min(0)
        .max(255)
        .describe("A word or phrase used to perform a quick search.")
        .optional(),
      sorts: z
        .array(sortSchema)
        .min(0)
        .max(2)
        .describe("A list of sorts applied to the results, at most 2 entries.")
        .optional(),
    }),
    handler: (input, client) => {
      const body: SearchCasesRequest = {};
      if (input.fields !== undefined) {
        body.fields = input.fields;
      }
      if (input.filter !== undefined) {
        body.filter = input.filter;
      }
      if (input.maxResults !== undefined) {
        body.maxResults = input.maxResults;
      }
      if (input.nextToken !== undefined) {
        body.nextToken = input.nextToken;
      }
      if (input.searchTerm !== undefined) {
        body.searchTerm = input.searchTerm;
      }
      if (input.sorts !== undefined) {
        body.sorts = input.sorts;
      }
      return client.searchCases(input.domainId as DomainId, body);
    },
  }),
  defineTool({
    name: "SearchRelatedItems",
    description: "Searches for related items that are associated with a case.",
    method: "POST",
    path: `${casePath}/related-items-search`,
    inputSchema: z.object({
      domainId: domainIdSchema,
      caseId: caseIdSchema,
      filters: z
        .array(
          z
            .object({
              comment: z.object({}).describe("A filter for related items of type Comment.").optional(),
              contact: z
                .object({
                  channel: z
                    .array(z.string().min(1).max(100))
                    .min(0)
                    .max(3)
                    .describe("A list of channels to filter on.")
                    .optional(),
                  contactArn: arnSchema.optional(),
                })
                .describe("A filter for related items of type Contact.")
                .optional(),
            })
            .describe("The list of types of related items and their parameters.")
        )
        .min(0)
        .max(10)
        .describe("The list of types of related items and their parameters to filter.")
        .optional(),
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(25)
        .describe("The maximum number of results to return per page.")
        .optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: SearchRelatedItemsRequest = {};
      if (input.filters !== undefined) {
        body.filters = input.filters;
      }
      if (input.maxResults !== undefined) {
        body.maxResults = input.maxResults;
      }
      if (input.nextToken !== undefined) {
        body.nextToken = input.nextToken;
      }
      return client.searchRelatedItems(input.domainId as DomainId, input.caseId as CaseId, body);
    },
  }),
  defineTool({
    name: "UntagResource",
    description: "Untags a resource.",
    method: "DELETE",
    path: `${tagsPath}#tagKeys`,
    inputSchema: z.object({
      arn: arnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(0)
        .max(50)
        .describe("List of tag keys to remove, at most 50 entries."),
    }),
    handler: (input, client) => client.untagResource(input.arn as Arn, input.tagKeys as TagKey[]),
  }),
  defineTool({
    name: "UpdateField",
    description: "Updates the properties of an existing field.",
    method: "PUT",
    path: fieldPath,
    inputSchema: z.object({
      domainId: domainIdSchema,
      fieldId: fieldIdSchema,
      description: z.string().min(0).max(255).describe("The description of the field.").optional(),
      name: z.string().min(1).max(100).describe("The name of the field.").optional(),
    }),
    handler: (input, client) => {
      const body: UpdateFieldRequest = {};
      if (input.description !== undefined) {
        body.description = input.description;
      }
      if (input.name !== undefined) {
        body.name = input.name;
      }
      return client.updateField(input.domainId as DomainId, input.fieldId as FieldId, body);
    },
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
  client?: ConnectCasesClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodType<JsonObject>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
