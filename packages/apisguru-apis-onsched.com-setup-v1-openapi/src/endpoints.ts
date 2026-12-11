/**
 * The single operation table of the OnSched Setup API.
 *
 * Every operation is one short row `"<method letter> <path>"`. The `/setup/v1`
 * prefix, the HTTP verb words and the operation ids are all derived at load
 * time, so the table costs almost nothing once minified and gzipped.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PREFIX = "/setup/v1";
const VERBS: Readonly<Record<string, string>> = { G: "GET", P: "POST", U: "PUT", D: "DELETE" };
const ID_VERBS: Readonly<Record<string, string>> = { G: "get", P: "create", U: "update", D: "delete" };

/** Operations whose hand-written helper name is part of the public API. */
const NAMED: Readonly<Record<string, string>> = {
  "G /appointments": "listAppointments",
  "G /companies": "getCompany",
  "P /companies": "createCompany",
  "G /customers/{id}": "getCustomer",
  "D /businessusers/{id}": "deleteBusinessUser",
  "G /companies/email/templates/{templateName}": "getEmailTemplate",
  "G /locations": "listLocations",
  "P /locations": "createLocation",
  "G /locations/{id}": "getLocation",
  "U /locations/{id}": "updateLocation",
  "G /resources/{id}": "getResource",
  "G /services/{id}": "getService",
};

const ROWS: readonly string[] = `
G /appointments
G /appointments/{id}
U /appointments/{id}/reassign/resource/{resourceId}
G /businessusers
P /businessusers
G /businessusers/permissions
G /businessusers/{email}/companies
D /businessusers/{id}
G /businessusers/{id}
U /businessusers/{id}
G /calendars
P /calendars
D /calendars/block/{id}
U /calendars/block/{id}
G /calendars/blocks/{id}
D /calendars/{id}
G /calendars/{id}
U /calendars/{id}
P /calendars/{id}/block
G /calendars/{id}/blocks
U /calendars/{id}/recover
G /calendars/{id}/services
G /companies
P /companies
U /companies
G /companies/domains
P /companies/domains
D /companies/domains/{id}
G /companies/domains/{id}
U /companies/domains/{id}
G /companies/email/templates
D /companies/email/templates/master
G /companies/email/templates/master
P /companies/email/templates/master
G /companies/email/templates/{templateName}
G /companies/regions
P /companies/regions
D /companies/regions/{id}
G /companies/regions/{id}
U /companies/regions/{id}
G /companies/timezones/{date}
G /customers
G /customers/{id}
G /customers/{id}/privacy
G /locations
P /locations
P /locations/bulk
D /locations/services/{id}
G /locations/services/{id}
D /locations/{id}
G /locations/{id}
U /locations/{id}
G /locations/{id}/appointmentreminders
U /locations/{id}/appointmentreminders
D /locations/{id}/deleteallimages
D /locations/{id}/deleteimage
G /locations/{id}/email/templates
P /locations/{id}/email/templates
D /locations/{id}/email/templates/master
G /locations/{id}/email/templates/master
P /locations/{id}/email/templates/master
D /locations/{id}/email/templates/{templateName}
G /locations/{id}/email/templates/{templateName}
D /locations/{id}/google/service/account
P /locations/{id}/google/service/account
U /locations/{id}/holidays/{holidayId}/{closed}
U /locations/{id}/recover
D /locations/{id}/services
G /locations/{id}/services
P /locations/{id}/services
U /locations/{id}/settings/scope/{settingsScope}
P /locations/{id}/uploadimage
G /resourcegroups
P /resourcegroups
D /resourcegroups/{id}
G /resourcegroups/{id}
U /resourcegroups/{id}
U /resourcegroups/{id}/recover
G /resources
P /resources
D /resources/allocations/{id}
G /resources/allocations/{id}
U /resources/allocations/{id}
D /resources/block/{id}
U /resources/block/{id}
G /resources/blocks/{id}
P /resources/bulk
U /resources/bulk
G /resources/timezones
D /resources/{id}
G /resources/{id}
U /resources/{id}
G /resources/{id}/allocations
P /resources/{id}/allocations
G /resources/{id}/availability
U /resources/{id}/availability
P /resources/{id}/block
G /resources/{id}/blocks
G /resources/{id}/calendar/auth/google/{googleEmailAddress}
G /resources/{id}/calendar/auth/outlook/{outlookEmailAddress}
D /resources/{id}/deleteimage
U /resources/{id}/reassign/appointments/{resourceId}
U /resources/{id}/recover
D /resources/{id}/services
P /resources/{id}/services
U /resources/{id}/services
P /resources/{id}/uploadimage
G /servicegroups
P /servicegroups
D /servicegroups/{id}
G /servicegroups/{id}
U /servicegroups/{id}
U /servicegroups/{id}/recover
G /services
P /services
D /services/allocations/{id}
G /services/allocations/{id}
U /services/allocations/{id}
D /services/block/{id}
U /services/block/{id}
G /services/blocks/{id}
P /services/calendar
D /services/calendar/{id}
D /services/{id}
G /services/{id}
U /services/{id}
G /services/{id}/allocations
P /services/{id}/allocations
P /services/{id}/allocations/bulk
G /services/{id}/availability
U /services/{id}/availability
P /services/{id}/block
G /services/{id}/blocks
G /services/{id}/calendar
D /services/{id}/deleteimage
U /services/{id}/recover
G /services/{id}/resources
P /services/{id}/uploadimage
`.trim().split("\n");

function camel(path: string): string {
  return path.replace(/[^a-zA-Z0-9]+(.)?/g, (_all, next: string | undefined) =>
    next ? next.toUpperCase() : ""
  );
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (() => {
  const used = new Map<string, number>();
  return ROWS.map((row): EndpointSpec => {
    const [verb = "G", rest = ""] = row.split(" ");
    const base = NAMED[row] ?? ID_VERBS[verb] + camel(rest);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    return {
      method: VERBS[verb] ?? "GET",
      path: PREFIX + rest,
      operationId: seen === 0 ? base : `${base}${seen}`,
    };
  });
})();

/** Placeholder names of a path template, in order. */
export function pathParams(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}
