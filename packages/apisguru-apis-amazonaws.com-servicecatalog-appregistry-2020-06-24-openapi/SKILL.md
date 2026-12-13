---
name: apisguru-apis-amazonaws-com-servicecatalog-appregistry-202-ca100
description: Call the AWS Service Catalog App Registry API (version 2020-06-24, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-servicecatalog-appregistry-2020-06-24-openapi. Use when a task mentions AWS Service Catalog App Registry or operations such as AssociateAttributeGroup, DisassociateAttributeGroup, GetAssociatedResource.
---

# AWS Service Catalog App Registry

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Service Catalog App Registry API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-servicecatalog-appregistry-2020-06-24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-servicecatalog-appregistry-2020-06-24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://servicecatalog-appregistry.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (24)

- `AssociateAttributeGroup` — `PUT /applications/{application}/attribute-groups/{attributeGroup}`: Associates an attribute group with an application to augment the application's metadata with the…
- `DisassociateAttributeGroup` — `DELETE /applications/{application}/attribute-groups/{attributeGroup}`: Disassociates an attribute group from an application to remove the extra attributes contained in…
- `GetAssociatedResource` — `GET /applications/{application}/resources/{resourceType}/{resource}`: Gets the resource associated with the application.
- `AssociateResource` — `PUT /applications/{application}/resources/{resourceType}/{resource}`: Associates a resource with an application.
- `DisassociateResource` — `DELETE /applications/{application}/resources/{resourceType}/{resource}`: Disassociates a resource from application.
- `ListApplications` — `GET /applications`: Retrieves a list of all of your applications.
- `CreateApplication` — `POST /applications`: Creates a new application that is the top-level node in a hierarchy of related cloud resource…
- `ListAttributeGroups` — `GET /attribute-groups`: Lists all attribute groups which you have access to.
- `CreateAttributeGroup` — `POST /attribute-groups`: Creates a new attribute group as a container for user-defined attributes.
- `GetApplication` — `GET /applications/{application}`: Retrieves metadata information about one of your applications.
- `DeleteApplication` — `DELETE /applications/{application}`: Deletes an application that is specified either by its application ID, name, or ARN.
- `UpdateApplication` — `PATCH /applications/{application}`: Updates an existing application with new attributes.
- `GetAttributeGroup` — `GET /attribute-groups/{attributeGroup}`: Retrieves an attribute group by its ARN, ID, or name.
- `DeleteAttributeGroup` — `DELETE /attribute-groups/{attributeGroup}`: Deletes an attribute group, specified either by its attribute group ID, name, or ARN.
- `UpdateAttributeGroup` — `PATCH /attribute-groups/{attributeGroup}`: Updates an existing attribute group with new details.
- `GetConfiguration` — `GET /configuration`: Retrieves a TagKey configuration from an account.
- `PutConfiguration` — `PUT /configuration`: Associates a TagKey configuration to an account.
- `ListAssociatedAttributeGroups` — `GET /applications/{application}/attribute-groups`: Lists all attribute groups that are associated with specified application.
- `ListAssociatedResources` — `GET /applications/{application}/resources`: Lists all of the resources that are associated with the specified application.
- `ListAttributeGroupsForApplication` — `GET /applications/{application}/attribute-group-details`: Lists the details of all attribute groups associated with a specific application.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists all of the tags on the resource.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns one or more tags (key-value pairs) to the specified resource.
- `SyncResource` — `POST /sync/{resourceType}/{resource}`: Syncs the resource with current AppRegistry records.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-servicecatalog-appregistry-2020-06-24-openapi/`.
