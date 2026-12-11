export interface EndpointRow {
  method: string;
  path: string;
  operationId: string;
  params: string[];
  body: boolean;
}

const row = (
  method: string,
  path: string,
  operationId: string,
  params: string,
  body: boolean
): EndpointRow => ({
  method,
  path,
  operationId,
  params: params === "" ? [] : params.split(","),
  body,
});

export const ENDPOINTS: EndpointRow[] = [
  row("POST", "/v1beta1/catalog:search", "datacatalog.catalog.search", "", true),
  row("GET", "/v1beta1/entries:lookup", "datacatalog.entries.lookup", "linkedResource,sqlResource", false),
  row("DELETE", "/v1beta1/{name}", "datacatalog.projects.locations.taxonomies.policyTags.delete", "name,force", false),
  row("GET", "/v1beta1/{name}", "datacatalog.projects.locations.taxonomies.policyTags.get", "name,readMask", false),
  row("PATCH", "/v1beta1/{name}", "datacatalog.projects.locations.taxonomies.policyTags.patch", "name,updateMask", true),
  row(
    "POST",
    "/v1beta1/{name}:rename",
    "datacatalog.projects.locations.tagTemplates.fields.enumValues.rename",
    "name",
    true
  ),
  row("GET", "/v1beta1/{parent}/entries", "datacatalog.projects.locations.entryGroups.entries.list", "parent,pageSize,pageToken,readMask", false),
  row("POST", "/v1beta1/{parent}/entries", "datacatalog.projects.locations.entryGroups.entries.create", "parent,entryId", true),
  row("GET", "/v1beta1/{parent}/entryGroups", "datacatalog.projects.locations.entryGroups.list", "parent,pageSize,pageToken", false),
  row("POST", "/v1beta1/{parent}/entryGroups", "datacatalog.projects.locations.entryGroups.create", "parent,entryGroupId", true),
  row("POST", "/v1beta1/{parent}/fields", "datacatalog.projects.locations.tagTemplates.fields.create", "parent,tagTemplateFieldId", true),
  row("GET", "/v1beta1/{parent}/policyTags", "datacatalog.projects.locations.taxonomies.policyTags.list", "parent,pageSize,pageToken", false),
  row("POST", "/v1beta1/{parent}/policyTags", "datacatalog.projects.locations.taxonomies.policyTags.create", "parent", true),
  row("POST", "/v1beta1/{parent}/tagTemplates", "datacatalog.projects.locations.tagTemplates.create", "parent,tagTemplateId", true),
  row("GET", "/v1beta1/{parent}/tags", "datacatalog.projects.locations.entryGroups.tags.list", "parent,pageSize,pageToken", false),
  row("POST", "/v1beta1/{parent}/tags", "datacatalog.projects.locations.entryGroups.tags.create", "parent", true),
  row("GET", "/v1beta1/{parent}/taxonomies", "datacatalog.projects.locations.taxonomies.list", "parent,filter,pageSize,pageToken", false),
  row("POST", "/v1beta1/{parent}/taxonomies", "datacatalog.projects.locations.taxonomies.create", "parent", true),
  row("GET", "/v1beta1/{parent}/taxonomies:export", "datacatalog.projects.locations.taxonomies.export", "parent,serializedTaxonomies,taxonomies", false),
  row("POST", "/v1beta1/{parent}/taxonomies:import", "datacatalog.projects.locations.taxonomies.import", "parent", true),
  row("POST", "/v1beta1/{resource}:getIamPolicy", "datacatalog.projects.locations.taxonomies.policyTags.getIamPolicy", "resource", true),
  row("POST", "/v1beta1/{resource}:setIamPolicy", "datacatalog.projects.locations.taxonomies.policyTags.setIamPolicy", "resource", true),
  row("POST", "/v1beta1/{resource}:testIamPermissions", "datacatalog.projects.locations.taxonomies.policyTags.testIamPermissions", "resource", true),
];
