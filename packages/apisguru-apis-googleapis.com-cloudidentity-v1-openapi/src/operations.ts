/**
 * Table-driven operation installer.
 *
 * One row per OpenAPI operation: `[method name, HTTP verb, path template]`.
 * Everything else is derived: reads (`GET`/`DELETE`) take an optional query
 * object, writes (`POST`/`PATCH`) take a body followed by an optional query.
 */

interface Transport {
  request<T>(
    method: string,
    pathTemplate: string,
    opts?: { pathParams?: Record<string, string>; query?: object; body?: unknown }
  ): Promise<T>;
}

const ROWS: ReadonlyArray<readonly [string, string, string]> = [
  ["listDevices", "GET", "/v1/devices"],
  ["createDevice", "POST", "/v1/devices"],
  ["listDeviceUsers", "GET", "/v1/{parent}/deviceUsers"],
  ["lookupDeviceUsers", "GET", "/v1/{parent}:lookup"],
  ["listClientStates", "GET", "/v1/{parent}/clientStates"],
  ["approveDeviceUser", "POST", "/v1/{name}:approve"],
  ["blockDeviceUser", "POST", "/v1/{name}:block"],
  ["cancelWipeDeviceUser", "POST", "/v1/{name}:cancelWipe"],
  ["wipeDeviceUser", "POST", "/v1/{name}:wipe"],
  ["listGroups", "GET", "/v1/groups"],
  ["createGroup", "POST", "/v1/groups"],
  ["lookupGroup", "GET", "/v1/groups:lookup"],
  ["searchGroups", "GET", "/v1/groups:search"],
  ["listMemberships", "GET", "/v1/{parent}/memberships"],
  ["createMembership", "POST", "/v1/{parent}/memberships"],
  ["modifyMembershipRoles", "POST", "/v1/{name}:modifyMembershipRoles"],
  ["checkTransitiveMembership", "GET", "/v1/{parent}/memberships:checkTransitiveMembership"],
  ["getMembershipGraph", "GET", "/v1/{parent}/memberships:getMembershipGraph"],
  ["lookupMembership", "GET", "/v1/{parent}/memberships:lookup"],
  ["searchDirectGroups", "GET", "/v1/{parent}/memberships:searchDirectGroups"],
  ["searchTransitiveGroups", "GET", "/v1/{parent}/memberships:searchTransitiveGroups"],
  ["searchTransitiveMemberships", "GET", "/v1/{parent}/memberships:searchTransitiveMemberships"],
  ["listUserInvitations", "GET", "/v1/{parent}/userinvitations"],
  ["cancelUserInvitation", "POST", "/v1/{name}:cancel"],
  ["isInvitableUser", "GET", "/v1/{name}:isInvitableUser"],
  ["sendUserInvitation", "POST", "/v1/{name}:send"],
  ["listInboundSamlSsoProfiles", "GET", "/v1/inboundSamlSsoProfiles"],
  ["createInboundSamlSsoProfile", "POST", "/v1/inboundSamlSsoProfiles"],
  ["listIdpCredentials", "GET", "/v1/{parent}/idpCredentials"],
  ["addIdpCredential", "POST", "/v1/{parent}/idpCredentials:add"],
  ["listInboundSsoAssignments", "GET", "/v1/inboundSsoAssignments"],
  ["createInboundSsoAssignment", "POST", "/v1/inboundSsoAssignments"],
  ["getInboundSsoAssignment", "GET", "/v1/{name}"],
  ["deleteInboundSsoAssignment", "DELETE", "/v1/{name}"],
  ["patchInboundSsoAssignment", "PATCH", "/v1/{name}"],
];

/** Derives the `operationId` of a row from its verb and path template. */
function operationId(verb: string, path: string): string {
  return `${verb.toLowerCase()}${path.replace(/[/{}:]/g, ".")}`;
}

/** Machine-readable manifest of every operation implemented by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<{ method: string; path: string; operationId: string }> = ROWS.map(
  (row) => ({ method: row[1], path: row[2], operationId: operationId(row[1], row[2]) })
);

type OperationMethod = (this: Transport, ...args: unknown[]) => Promise<unknown>;

/** Installs one typed method per row on the client prototype. */
export function installOperations(proto: Record<string, OperationMethod>): void {
  for (const [name, verb, template] of ROWS) {
    const read = verb === "GET" || verb === "DELETE";
    const open = template.indexOf("{");
    const param = open < 0 ? "" : template.slice(open + 1, template.indexOf("}", open));
    proto[name] = function (this: Transport, ...args: unknown[]): Promise<unknown> {
      let index = 0;
      const opts: { pathParams?: Record<string, string>; query?: object; body?: unknown } = {};
      if (param) {
        opts.pathParams = { [param]: args[index++] as string };
      }
      if (read) {
        opts.query = args[index] as object;
      } else {
        opts.body = args[index++];
        opts.query = args[index] as object;
      }
      return this.request(verb, template, opts);
    };
  }
}
