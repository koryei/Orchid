/**
 * Compact endpoint table for the PI Web API 2018 SP1 OpenAPI document
 * (`apisguru-apis-osisoft.com-1.11.1.5383-swagger`).
 *
 * Each line is `<path> <letters>` where every letter maps to one HTTP method:
 * `g` GET, `p` POST, `u` PUT, `a` PATCH, `d` DELETE, `h` HEAD, `o` OPTIONS.
 * Paths are listed exactly as they appear in the OpenAPI document, including
 * its `#name` / `#path` / `#userIdentity` pseudo-segments.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Letter to HTTP method mapping used by {@link ENDPOINT_TABLE}. */
export const METHOD_BY_LETTER: Readonly<Record<string, string>> = {
  g: "GET",
  p: "POST",
  u: "PUT",
  a: "PATCH",
  d: "DELETE",
  h: "HEAD",
  o: "OPTIONS",
};

/** The raw table: one `<path> <methods>` line per OpenAPI path item. */
export const ENDPOINT_TABLE = `/ g
/analyses g
/analyses/search g
/analyses/{webId} gad
/analyses/{webId}/categories g
/analyses/{webId}/security g
/analyses/{webId}/securityentries gp
/analyses/{webId}/securityentries/{name} gud
/analysiscategories g
/analysiscategories/{webId} gad
/analysiscategories/{webId}/security g
/analysiscategories/{webId}/securityentries gp
/analysiscategories/{webId}/securityentries/{name} gud
/analysisruleplugins g
/analysisruleplugins/{webId} g
/analysisrules g
/analysisrules/{webId} gad
/analysisrules/{webId}/analysisrules gp
/analysistemplates gp
/analysistemplates/search g
/analysistemplates/{webId} gad
/analysistemplates/{webId}/categories g
/analysistemplates/{webId}/security g
/analysistemplates/{webId}/securityentries gp
/analysistemplates/{webId}/securityentries/{name} gud
/assetdatabases g
/assetdatabases/{webId} gad
/assetdatabases/{webId}/analyses g
/assetdatabases/{webId}/analysiscategories gp
/assetdatabases/{webId}/analysistemplates gp
/assetdatabases/{webId}/attributecategories gp
/assetdatabases/{webId}/elementattributes g
/assetdatabases/{webId}/elementcategories gp
/assetdatabases/{webId}/elements gp
/assetdatabases/{webId}/elementtemplates gp
/assetdatabases/{webId}/enumerationsets gp
/assetdatabases/{webId}/eventframeattributes g
/assetdatabases/{webId}/eventframes gp
/assetdatabases/{webId}/export g
/assetdatabases/{webId}/import p
/assetdatabases/{webId}/referencedelements gpd
/assetdatabases/{webId}/security g
/assetdatabases/{webId}/securityentries gp
/assetdatabases/{webId}/securityentries/{name} gud
/assetdatabases/{webId}/tablecategories gp
/assetdatabases/{webId}/tables gp
/assetservers g
/assetservers#name g
/assetservers#path g
/assetservers/{webId} g
/assetservers/{webId}/analysisruleplugins g
/assetservers/{webId}/assetdatabases gp
/assetservers/{webId}/notificationcontacttemplates gp
/assetservers/{webId}/notificationplugins g
/assetservers/{webId}/security g
/assetservers/{webId}/securityentries gp
/assetservers/{webId}/securityentries/{name} gud
/assetservers/{webId}/securityidentities gp
/assetservers/{webId}/securityidentities#userIdentity g
/assetservers/{webId}/securitymappings gp
/assetservers/{webId}/timeruleplugins g
/assetservers/{webId}/unitclasses gp
/attributecategories g
/attributecategories/{webId} gad
/attributecategories/{webId}/security g
/attributecategories/{webId}/securityentries gp
/attributecategories/{webId}/securityentries/{name} gud
/attributes g
/attributes/multiple g
/attributes/search g
/attributes/{webId} gad
/attributes/{webId}/attributes gp
/attributes/{webId}/categories g
/attributes/{webId}/config p
/attributes/{webId}/value gu
/attributetemplates g
/attributetemplates/{webId} gad
/attributetemplates/{webId}/attributetemplates gp
/attributetemplates/{webId}/categories g
/attributetraits g
/attributetraits/{name} g
/batch p
/calculation/intervals g
/calculation/recorded g
/calculation/summary g
/calculation/times g
/channels/instances g
/dataservers g
/dataservers#name g
/dataservers#path g
/dataservers/{webId} g
/dataservers/{webId}/enumerationsets gp
/dataservers/{webId}/license g
/dataservers/{webId}/points gp
/elementcategories g
/elementcategories/{webId} gad
/elementcategories/{webId}/security g
/elementcategories/{webId}/securityentries gp
/elementcategories/{webId}/securityentries/{name} gud
/elements g
/elements/multiple g
/elements/search g
/elements/searchbyattribute p
/elements/searchbyattribute/{searchId} g
/elements/{webId} gad
/elements/{webId}/analyses gp
/elements/{webId}/attributes gp
/elements/{webId}/categories g
/elements/{webId}/config p
/elements/{webId}/elementattributes g
/elements/{webId}/elements gp
/elements/{webId}/eventframes g
/elements/{webId}/notificationrules gp
/elements/{webId}/paths g
/elements/{webId}/referencedelements gpd
/elements/{webId}/security g
/elements/{webId}/securityentries gp
/elements/{webId}/securityentries/{name} gud
/elementtemplates g
/elementtemplates/{webId} gad
/elementtemplates/{webId}/analysistemplates g
/elementtemplates/{webId}/attributetemplates gp
/elementtemplates/{webId}/baseelementtemplates g
/elementtemplates/{webId}/categories g
/elementtemplates/{webId}/derivedelementtemplates g
/elementtemplates/{webId}/notificationruletemplates gp
/elementtemplates/{webId}/security g
/elementtemplates/{webId}/securityentries gp
/elementtemplates/{webId}/securityentries/{name} gud
/enumerationsets g
/enumerationsets/{webId} gad
/enumerationsets/{webId}/enumerationvalues gp
/enumerationsets/{webId}/security g
/enumerationsets/{webId}/securityentries gp
/enumerationsets/{webId}/securityentries/{name} gud
/enumerationvalues g
/enumerationvalues/{webId} gad
/eventframes g
/eventframes/multiple g
/eventframes/search g
/eventframes/searchbyattribute p
/eventframes/searchbyattribute/{searchId} g
/eventframes/{webId} gad
/eventframes/{webId}/acknowledge a
/eventframes/{webId}/annotations gp
/eventframes/{webId}/annotations/{id} gad
/eventframes/{webId}/annotations/{id}/attachment/media d
/eventframes/{webId}/annotations/{id}/attachment/media/metadata g
/eventframes/{webId}/attributes gp
/eventframes/{webId}/attributes/capture p
/eventframes/{webId}/categories g
/eventframes/{webId}/config p
/eventframes/{webId}/eventframeattributes g
/eventframes/{webId}/eventframes gp
/eventframes/{webId}/referencedelements g
/eventframes/{webId}/security g
/eventframes/{webId}/securityentries gp
/eventframes/{webId}/securityentries/{name} gud
/notificationcontacttemplates g
/notificationcontacttemplates/search g
/notificationcontacttemplates/{webId} gad
/notificationcontacttemplates/{webId}/notificationcontacttemplates g
/notificationcontacttemplates/{webId}/security g
/notificationcontacttemplates/{webId}/securityentries gp
/notificationcontacttemplates/{webId}/securityentries/{name} gud
/notificationplugIns g
/notificationplugins/{webId} g
/notificationrules g
/notificationrules/search g
/notificationrules/{webId} gad
/notificationrules/{webId}/notificationrulesubscribers gp
/notificationrules/{webId}/security g
/notificationrules/{webId}/securityentries gp
/notificationrules/{webId}/securityentries/{name} gud
/notificationrulesubscribers g
/notificationrulesubscribers/{webId} gad
/notificationrulesubscribers/{webId}/notificationrulesubscribers g
/notificationruletemplates g
/notificationruletemplates/search g
/notificationruletemplates/{webId} gad
/notificationruletemplates/{webId}/notificationrulesubscribers gp
/notificationruletemplates/{webId}/security g
/notificationruletemplates/{webId}/securityentries gp
/notificationruletemplates/{webId}/securityentries/{name} gud
/points g
/points/multiple g
/points/{webId} gad
/points/{webId}/attributes g
/points/{webId}/attributes/{name} g
/securityidentities g
/securityidentities/{webId} gad
/securityidentities/{webId}/security g
/securityidentities/{webId}/securityentries g
/securityidentities/{webId}/securityentries/{name} g
/securityidentities/{webId}/securitymappings g
/securitymappings g
/securitymappings/{webId} gad
/securitymappings/{webId}/security g
/securitymappings/{webId}/securityentries g
/securitymappings/{webId}/securityentries/{name} g
/streams/updates/{marker} g
/streams/{webId}/channel g
/streams/{webId}/end g
/streams/{webId}/interpolated g
/streams/{webId}/interpolatedattimes g
/streams/{webId}/plot g
/streams/{webId}/recorded gp
/streams/{webId}/recordedattime g
/streams/{webId}/recordedattimes g
/streams/{webId}/summary g
/streams/{webId}/updates p
/streams/{webId}/value gp
/streamsets/channel g
/streamsets/end g
/streamsets/interpolated g
/streamsets/interpolatedattimes g
/streamsets/joined g
/streamsets/plot g
/streamsets/recorded gp
/streamsets/recordedattime g
/streamsets/recordedattimes g
/streamsets/summary g
/streamsets/updates gp
/streamsets/value gp
/streamsets/{webId}/channel g
/streamsets/{webId}/end g
/streamsets/{webId}/interpolated g
/streamsets/{webId}/interpolatedattimes g
/streamsets/{webId}/plot g
/streamsets/{webId}/recorded gp
/streamsets/{webId}/recordedattime g
/streamsets/{webId}/recordedattimes g
/streamsets/{webId}/summary g
/streamsets/{webId}/value gp
/system g
/system/cacheinstances g
/system/configuration g
/system/configuration/{key} gd
/system/status g
/system/userinfo g
/system/versions g
/tablecategories g
/tablecategories/{webId} gad
/tablecategories/{webId}/security g
/tablecategories/{webId}/securityentries gp
/tablecategories/{webId}/securityentries/{name} gud
/tables g
/tables/{webId} gad
/tables/{webId}/categories g
/tables/{webId}/data gu
/tables/{webId}/security g
/tables/{webId}/securityentries gp
/tables/{webId}/securityentries/{name} gud
/timeruleplugins g
/timeruleplugins/{webId} g
/timerules g
/timerules/{webId} gad
/unitclasses g
/unitclasses/{webId} gad
/unitclasses/{webId}/canonicalunit g
/unitclasses/{webId}/units gp
/units g
/units/{webId} gad`;

/** Turn an OpenAPI path into a PascalCase identifier fragment. */
function pathToName(path: string): string {
  const parts = path.split(/[^A-Za-z0-9]+/).filter((part) => part.length > 0);
  if (parts.length === 0) {
    return "Root";
  }
  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

/**
 * Expand {@link ENDPOINT_TABLE} into one {@link EndpointSpec} per
 * `(METHOD, path)` pair, deriving a stable `operationId` for each.
 */
export function parseEndpointTable(table: string): EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  for (const rawLine of table.split("\n")) {
    const line = rawLine.trim();
    if (line.length === 0) {
      continue;
    }
    const splitAt = line.lastIndexOf(" ");
    const path = line.slice(0, splitAt);
    const letters = line.slice(splitAt + 1);
    const name = pathToName(path);
    for (const letter of letters) {
      const method = METHOD_BY_LETTER[letter];
      if (method === undefined) {
        throw new Error(`Unknown method letter "${letter}" for path ${path}`);
      }
      endpoints.push({
        method,
        path,
        operationId: `${method.toLowerCase()}${name}`,
      });
    }
  }
  return endpoints;
}

/** 100% of the operations defined in the PI Web API OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseEndpointTable(ENDPOINT_TABLE);
