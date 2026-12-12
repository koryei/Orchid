---
name: apisguru-apis-googleapis-com-people-v1-openapi
description: Call the People API API (version v1, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-people-v1-openapi. Use when a task mentions People API or operations such as people.contactGroups.list, people.contactGroups.create, people.contactGroups.batchGet.
---

# People API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the People API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-people-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-people-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://people.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (23)

- `people.contactGroups.list` — `GET /v1/contactGroups`: List all contact groups owned by the authenticated user.
- `people.contactGroups.create` — `POST /v1/contactGroups`: Create a new contact group owned by the authenticated user.
- `people.contactGroups.batchGet` — `GET /v1/contactGroups:batchGet`: Get a list of contact groups owned by the authenticated user by specifying a list of contact group…
- `people.otherContacts.list` — `GET /v1/otherContacts`: List all "Other contacts", that is contacts that are not in a contact group.
- `people.otherContacts.search` — `GET /v1/otherContacts:search`: Provides a list of contacts in the authenticated user's other contacts that matches the search…
- `people.people.batchCreateContacts` — `POST /v1/people:batchCreateContacts`: Create a batch of new contacts and return the PersonResponses for the newly Mutate requests for…
- `people.people.batchDeleteContacts` — `POST /v1/people:batchDeleteContacts`: Delete a batch of contacts.
- `people.people.getBatchGet` — `GET /v1/people:batchGet`: Provides information about a list of specific people by specifying a list of requested resource…
- `people.people.batchUpdateContacts` — `POST /v1/people:batchUpdateContacts`: Update a batch of contacts and return a map of resource names to PersonResponses for the updated…
- `people.people.createContact` — `POST /v1/people:createContact`: Create a new contact and return the person resource for that contact.
- `people.people.listDirectoryPeople` — `GET /v1/people:listDirectoryPeople`: Provides a list of domain profiles and domain contacts in the authenticated user's domain directory.
- `people.people.searchContacts` — `GET /v1/people:searchContacts`: Provides a list of contacts in the authenticated user's grouped contacts that matches the search…
- `people.people.searchDirectoryPeople` — `GET /v1/people:searchDirectoryPeople`: Provides a list of domain profiles and domain contacts in the authenticated user's domain…
- `people.people.get` — `GET /v1/{resourceName}`: Provides information about a person by specifying a resource name.
- `people.contactGroups.update` — `PUT /v1/{resourceName}`: Update the name of an existing contact group owned by the authenticated user.
- `people.contactGroups.delete` — `DELETE /v1/{resourceName}`: Delete an existing contact group owned by the authenticated user by specifying a contact group…
- `people.people.connections.list` — `GET /v1/{resourceName}/connections`: Provides a list of the authenticated user's contacts.
- `people.contactGroups.members.modify` — `POST /v1/{resourceName}/members:modify`: Modify the members of a contact group owned by the authenticated user.
- `people.otherContacts.copyOtherContactToMyContactsGroup` — `POST /v1/{resourceName}:copyOtherContactToMyContactsGroup`: Copies an "Other contact" to a new contact in the user's "myContacts" group Mutate requests for…
- `people.people.deleteContact` — `DELETE /v1/{resourceName}:deleteContact`: Delete a contact person.
- `people.people.deleteContactPhoto` — `DELETE /v1/{resourceName}:deleteContactPhoto`: Delete a contact's photo.
- `people.people.updateContact` — `PATCH /v1/{resourceName}:updateContact`: Update contact data for an existing contact person.
- `people.people.updateContactPhoto` — `PATCH /v1/{resourceName}:updateContactPhoto`: Update a contact's photo.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-people-v1-openapi/`.
