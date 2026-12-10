/**
 * Semantic MCP (Model Context Protocol) server surface for the eDRV API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link EdrvClient}.
 */
import { z } from "zod";
import { EdrvClient } from "./client";
import type { JsonValue } from "./client";

/** A single MCP tool exposing one eDRV operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: EdrvClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: EdrvClient) => Promise<unknown>;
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
    handler: (args: unknown, client: EdrvClient): Promise<unknown> => config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Recursive JSON schema so validated payloads line up with the SDK's JSON types. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(z.string(), jsonValue)])
);

const resourceId = z.string().min(1).max(256).describe("eDRV resource identifier");

const pagination = {
  paginate_limit: z.number().int().min(1).max(1000).optional().describe("Number of results per page"),
  paginate_page: z.string().optional().describe("The queried page index"),
  paginate_enabled: z.boolean().optional().describe("Enable pagination"),
  sort_by: z.string().optional().describe("Sort data by this key"),
  sort_order: z.enum(["desc", "asc"]).optional().describe("asc to sort ascending (default desc)"),
  "createdAt[$gte]": z.string().optional().describe("Creation date lower bound as ISO string"),
  "createdAt[$lte]": z.string().optional().describe("Creation date upper bound as ISO string"),
  "updatedAt[$gte]": z.string().optional().describe("Update date lower bound as ISO string"),
  "updatedAt[$lte]": z.string().optional().describe("Update date upper bound as ISO string"),
  include_organization: z.boolean().optional().describe("Populate organization"),
};

const populates = {
  include_chargestation: z.boolean().optional().describe("Populate chargestation"),
  include_connector: z.boolean().optional().describe("Populate connector"),
  include_driver: z.boolean().optional().describe("Populate driver"),
  include_evse: z.boolean().optional().describe("Populate evse"),
  include_rate: z.boolean().optional().describe("Populate rate"),
  include_reservation: z.boolean().optional().describe("Populate reservation"),
  include_token: z.boolean().optional().describe("Populate token"),
};

const addressSchema = z
  .object({
    city: z.string().optional(),
    country: z.string().optional(),
    postalCode: z.string().optional(),
    state: z.string().optional(),
    streetAndNumber: z.string().optional(),
  })
  .strict();

const phoneSchema = z
  .object({ home: z.string().optional(), mobile: z.string().optional(), work: z.string().optional() })
  .strict();

const chargeStationSchema = z
  .object({
    location: z.string().optional(),
    manufacturer: z.string().optional(),
    model: z.string().optional(),
    protocol: z.string().optional(),
    public: z.boolean().optional(),
  })
  .strict();

const connectorSchema = z
  .object({
    chargestation: z.string().optional(),
    format: z.string().optional(),
    power: z.number().int().optional(),
    power_type: z.string().optional(),
    rate: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const driverCreateSchema = z
  .object({
    active: z.boolean().optional(),
    address: addressSchema.optional(),
    email: z.string().optional(),
    firstname: z.string().min(1),
    lastname: z.string().min(1),
    phone: phoneSchema.optional(),
    source: z.enum(["physical", "slack", "telegram", "sms"]),
  })
  .strict();

const driverPatchSchema = z
  .object({
    active: z.boolean().optional(),
    address: addressSchema.optional(),
    email: z.string().optional(),
    firstname: z.string().optional(),
    lastname: z.string().optional(),
    phone: phoneSchema.optional(),
    source: z.string().optional(),
    tokens: z.array(jsonValue).optional(),
  })
  .strict();

const coordinatesSchema = z.object({ latitude: z.number().optional(), longitude: z.number().optional() }).strict();

const locationCreateSchema = z
  .object({
    active: z.boolean().optional(),
    address: addressSchema,
    chargestations: z.array(jsonValue).optional(),
    coordinates: coordinatesSchema,
    operatorName: z.string().min(1),
  })
  .strict();

const openingHoursSchema = z.record(
  z.string(),
  z.array(z.object({ endTime: z.string().optional(), startTime: z.string().optional() }).strict())
);

const locationPatchSchema = z
  .object({
    active: z.boolean().optional(),
    address: addressSchema.optional(),
    chargestations: z.array(jsonValue).optional(),
    coordinates: coordinatesSchema.optional(),
    openingHours: openingHoursSchema.optional(),
    operatorName: z.string().optional(),
    timezone: z.string().optional(),
  })
  .strict();

const organizationPatchSchema = z
  .object({
    active: z.boolean().optional(),
    address: addressSchema.optional(),
    channels: z
      .object({ slack: z.record(z.string(), jsonValue).optional(), telegram: z.record(z.string(), jsonValue).optional() })
      .strict()
      .optional(),
    configurations: z
      .object({ basicAuthEnabled: z.boolean().optional(), basicAuthPassword: z.boolean().optional() })
      .strict()
      .optional(),
    links: z
      .object({ about: z.string().optional(), contact: z.string().optional(), privacy: z.string().optional(), support: z.string().optional() })
      .strict()
      .optional(),
    locations: z.array(jsonValue).optional(),
    logo: z.string().optional(),
    name: z.string().optional(),
    otp: z.string().optional(),
    stripe_connected_account_id: z.string().optional(),
    stripe_country: z.string().optional(),
    stripe_currency: z.string().optional(),
    stripe_reserve_amount: z.number().int().optional(),
    support: z
      .object({
        business_hours: z.string().optional(),
        chat: z.object({ type: z.string().optional(), value: z.string().optional() }).strict().optional(),
        contact_number: z.string().optional(),
        email: z.string().optional(),
      })
      .strict()
      .optional(),
    supportChat: z.object({ id: z.string().optional(), name: z.string().optional() }).strict().optional(),
    theme: z
      .object({ colors: z.object({ primary: z.string().optional(), secondary: z.string().optional() }).strict().optional() })
      .strict()
      .optional(),
  })
  .strict();

const reservationPatchSchema = z
  .object({
    connector: z.number().int().min(1).optional(),
    driver: z.string().optional(),
    endDate: z.string().optional(),
    evse: z.number().int().min(1).optional(),
  })
  .strict();

const tokenSchema = z
  .object({
    active: z.boolean().optional(),
    channel: z.enum(["physical", "slack", "telegram", "sms"]).optional(),
    driver: z.string().optional(),
    physicalId: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const tokenCreateSchema = z
  .object({
    active: z.boolean(),
    channel: z.enum(["physical", "slack", "telegram", "sms"]),
    driver: z.string().min(1),
    physicalId: z.string().min(1),
    type: z.string().optional(),
  })
  .strict();

const variableSchema = z
  .object({
    value: z.string().optional(),
    variable: z
      .enum([
        "MeterValueSampleInterval",
        "HeartbeatInterval",
        "ConnectionTimeOut",
        "WebSocketPingInterval",
        "TransactionMessageRetryInterval",
        "TransactionMessageAttempts",
      ])
      .optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 * Handlers destructure path parameters so they are never echoed into the query string.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_charge_stations",
    description: "Lists charge stations, optionally filtered by organization, location, online/active/public flags.",
    method: "GET",
    path: "/v1/chargestations",
    inputSchema: z
      .object({
        ...pagination,
        organization: z.string().optional().describe("Filter by organization id"),
        location: z.string().optional().describe("Filter by location id"),
        online: z.boolean().optional().describe("Filter by online status"),
        active: z.boolean().optional().describe("Filter by admin activation"),
        public: z.boolean().optional().describe("Filter by public visibility"),
        include_location: z.boolean().optional().describe("Populate location"),
        include_evses: z.boolean().optional().describe("Populate evses"),
      })
      .strict(),
    handler: (input, client) => client.getChargeStations(input),
  }),
  defineTool({
    name: "post_charge_stations",
    description: "Creates a new charge station from its location, manufacturer, model, protocol and public flag.",
    method: "POST",
    path: "/v1/chargestations",
    inputSchema: z.object({ body: chargeStationSchema }).strict(),
    handler: (input, client) => client.postChargeStations(input.body),
  }),
  defineTool({
    name: "delete_charge_station",
    description: "Deletes a charge station by id.",
    method: "DELETE",
    path: "/v1/chargestations/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.deleteChargeStation(input.id),
  }),
  defineTool({
    name: "get_charge_station",
    description: "Fetches one charge station, optionally populating location, evses and organization.",
    method: "GET",
    path: "/v1/chargestations/{id}",
    inputSchema: z
      .object({
        id: resourceId,
        include_location: z.boolean().optional(),
        include_evses: z.boolean().optional(),
        include_organization: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getChargeStation(id, query);
    },
  }),
  defineTool({
    name: "patch_charge_station",
    description: "Updates a charge station's properties.",
    method: "PATCH",
    path: "/v1/chargestations/{id}",
    inputSchema: z.object({ id: resourceId, body: chargeStationSchema }).strict(),
    handler: (input, client) => client.patchChargeStation(input.id, input.body),
  }),
  defineTool({
    name: "get_charge_station_connectors",
    description: "Lists the connectors of a charge station.",
    method: "GET",
    path: "/v1/chargestations/{id}/connectors",
    inputSchema: z
      .object({
        ...pagination,
        id: resourceId,
        include_evse: z.boolean().optional().describe("Populate evse"),
        include_rate: z.boolean().optional().describe("Populate rate"),
      })
      .strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getChargeStationConnectors(id, query);
    },
  }),
  defineTool({
    name: "get_commands",
    description: "Lists command records with pagination and optional chargestation, driver, transaction and organization populates.",
    method: "GET",
    path: "/v1/commands",
    inputSchema: z
      .object({
        ...pagination,
        ...populates,
        include_transaction: z.boolean().optional().describe("Populate transaction"),
      })
      .strict(),
    handler: (input, client) => client.getCommands(input),
  }),
  defineTool({
    name: "cancel_reservation",
    description: "Requests cancellation of an existing reservation; waits up to 60 seconds for the charge station.",
    method: "POST",
    path: "/v1/commands/cancelreservation",
    inputSchema: z.object({ body: z.object({ reservation: z.string().min(1) }).strict() }).strict(),
    handler: (input, client) => client.cancelreservation(input.body),
  }),
  defineTool({
    name: "delete_charging_schedule",
    description: "Deletes a smart charging schedule by id.",
    method: "DELETE",
    path: "/v1/commands/chargingschedule",
    inputSchema: z.object({ body: z.object({ id: z.string().min(1) }).strict() }).strict(),
    handler: (input, client) => client.deletechargingschedule(input.body),
  }),
  defineTool({
    name: "set_charging_schedule",
    description: "Sets charging power or current limits for a charger connector over a schedule window.",
    method: "POST",
    path: "/v1/commands/chargingschedule",
    inputSchema: z
      .object({
        body: z
          .object({
            connector: z.string().optional(),
            schedule: z
              .array(
                z
                  .object({
                    startDate: z.string().optional(),
                    endDate: z.string().optional(),
                    limit: z.number().optional(),
                    unit: z.string().optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.setchargingschedule(input.body),
  }),
  defineTool({
    name: "remote_start",
    description: "Requests a remote start command and waits for the charge station to process it.",
    method: "POST",
    path: "/v1/commands/remotestart",
    inputSchema: z
      .object({
        body: z
          .object({
            chargestation: z.string().optional(),
            connector: z.string().optional(),
            driver: z.string().optional(),
            token: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.remotestart(input.body),
  }),
  defineTool({
    name: "remote_stop",
    description: "Requests a remote stop of a running transaction.",
    method: "POST",
    path: "/v1/commands/remotestop",
    inputSchema: z
      .object({
        body: z
          .object({ chargestation: z.string().optional(), driver: z.string().optional(), transaction: z.string().optional() })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.remotestop(input.body),
  }),
  defineTool({
    name: "reserve",
    description: "Requests a connector reservation for a driver until an end date.",
    method: "POST",
    path: "/v1/commands/reserve",
    inputSchema: z
      .object({
        body: z
          .object({
            chargestation: z.string().optional(),
            connector: z.string().optional(),
            driver: z.string().optional(),
            endDate: z.string().optional(),
            token: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.reserve(input.body),
  }),
  defineTool({
    name: "reset_charge_station",
    description: "Requests a soft or hard reset of a charge station.",
    method: "POST",
    path: "/v1/commands/reset",
    inputSchema: z
      .object({ body: z.object({ chargestation: z.string().optional(), type: z.string().optional() }).strict() })
      .strict(),
    handler: (input, client) => client.reset(input.body),
  }),
  defineTool({
    name: "unlock_connector",
    description: "Requests an unlock command for a charge station connector.",
    method: "POST",
    path: "/v1/commands/unlockconnector",
    inputSchema: z
      .object({ body: z.object({ chargestation: z.string().optional(), connector: z.string().optional() }).strict() })
      .strict(),
    handler: (input, client) => client.unlockconnector(input.body),
  }),
  defineTool({
    name: "get_variables",
    description: "Gets the OCPP configuration variables of a charge station.",
    method: "GET",
    path: "/v1/commands/{id}/variables",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getVariables(input.id),
  }),
  defineTool({
    name: "patch_charge_station_variable",
    description: "Updates one OCPP configuration variable on a charge station.",
    method: "PATCH",
    path: "/v1/commands/{id}/variables",
    inputSchema: z.object({ id: resourceId, body: variableSchema }).strict(),
    handler: (input, client) => client.patchChargeStationVariable(input.id, input.body),
  }),
  defineTool({
    name: "get_configurations",
    description: "Lists configuration records with pagination and sorting.",
    method: "GET",
    path: "/v1/configurations",
    inputSchema: z.object({ ...pagination }).strict(),
    handler: (input, client) => client.getConfigurations(input),
  }),
  defineTool({
    name: "post_configurations",
    description: "Creates a configuration key/value pair.",
    method: "POST",
    path: "/v1/configurations",
    inputSchema: z.object({ body: z.object({ key: z.string().optional(), value: z.string().optional() }).strict() }).strict(),
    handler: (input, client) => client.postConfigurations(input.body),
  }),
  defineTool({
    name: "get_configuration",
    description: "Fetches a single configuration by id.",
    method: "GET",
    path: "/v1/configurations/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getConfiguration(input.id),
  }),
  defineTool({
    name: "get_connectors",
    description: "Lists connectors with pagination and optional evse, organization and rate populates.",
    method: "GET",
    path: "/v1/connectors",
    inputSchema: z.object({ ...pagination, include_evse: z.boolean().optional(), include_rate: z.boolean().optional() }).strict(),
    handler: (input, client) => client.getConnectors(input),
  }),
  defineTool({
    name: "post_connectors",
    description: "Creates a connector attached to a charge station.",
    method: "POST",
    path: "/v1/connectors",
    inputSchema: z.object({ body: connectorSchema }).strict(),
    handler: (input, client) => client.postConnectors(input.body),
  }),
  defineTool({
    name: "delete_connector",
    description: "Deletes a connector by id.",
    method: "DELETE",
    path: "/v1/connectors/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.deleteConnector(input.id),
  }),
  defineTool({
    name: "get_connector",
    description: "Fetches one connector with optional evse, organization and rate populates.",
    method: "GET",
    path: "/v1/connectors/{id}",
    inputSchema: z.object({ id: resourceId, include_evse: z.boolean().optional(), include_rate: z.boolean().optional() }).strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getConnector(id, query);
    },
  }),
  defineTool({
    name: "patch_connector",
    description: "Updates a connector's properties.",
    method: "PATCH",
    path: "/v1/connectors/{id}",
    inputSchema: z.object({ id: resourceId, body: connectorSchema }).strict(),
    handler: (input, client) => client.patchConnector(input.id, input.body),
  }),
  defineTool({
    name: "get_drivers",
    description: "Lists drivers with pagination and optional tokens, group and organization populates.",
    method: "GET",
    path: "/v1/drivers",
    inputSchema: z
      .object({
        ...pagination,
        active: z.boolean().optional().describe("Get a list of active drivers"),
        include_tokens: z.boolean().optional().describe("Populate tokens"),
        include_group: z.boolean().optional().describe("Populate group"),
      })
      .strict(),
    handler: (input, client) => client.getDrivers(input),
  }),
  defineTool({
    name: "post_drivers",
    description: "Creates a driver with a name, source channel and optional contact details.",
    method: "POST",
    path: "/v1/drivers",
    inputSchema: z.object({ body: driverCreateSchema }).strict(),
    handler: (input, client) => client.postDrivers(input.body),
  }),
  defineTool({
    name: "delete_driver",
    description: "Deletes a driver by id.",
    method: "DELETE",
    path: "/v1/drivers/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.deleteDriver(input.id),
  }),
  defineTool({
    name: "get_driver",
    description: "Fetches one driver with optional tokens, group and organization populates.",
    method: "GET",
    path: "/v1/drivers/{id}",
    inputSchema: z
      .object({
        id: resourceId,
        include_tokens: z.boolean().optional(),
        include_group: z.boolean().optional(),
        include_organization: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getDriver(id, query);
    },
  }),
  defineTool({
    name: "patch_driver",
    description: "Updates a driver's contact details, tokens or activation state.",
    method: "PATCH",
    path: "/v1/drivers/{id}",
    inputSchema: z.object({ id: resourceId, body: driverPatchSchema }).strict(),
    handler: (input, client) => client.patchDriver(input.id, input.body),
  }),
  defineTool({
    name: "delete_location",
    description: "Deletes a location by id.",
    method: "DELETE",
    path: "/v1/location/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.deleteLocation(input.id),
  }),
  defineTool({
    name: "get_location",
    description: "Fetches one location with optional chargestations and organization populates.",
    method: "GET",
    path: "/v1/location/{id}",
    inputSchema: z
      .object({
        id: resourceId,
        include_chargestations: z.boolean().optional(),
        include_organization: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getLocation(id, query);
    },
  }),
  defineTool({
    name: "patch_location",
    description: "Updates a location's address, coordinates, opening hours or operator.",
    method: "PATCH",
    path: "/v1/location/{id}",
    inputSchema: z.object({ id: resourceId, body: locationPatchSchema }).strict(),
    handler: (input, client) => client.patchLocation(input.id, input.body),
  }),
  defineTool({
    name: "get_locations",
    description: "Lists locations with pagination and optional organization populate.",
    method: "GET",
    path: "/v1/locations",
    inputSchema: z.object({ ...pagination }).strict(),
    handler: (input, client) => client.getLocations(input),
  }),
  defineTool({
    name: "post_locations",
    description: "Creates a location from an operator name, address and coordinates.",
    method: "POST",
    path: "/v1/locations",
    inputSchema: z.object({ body: locationCreateSchema }).strict(),
    handler: (input, client) => client.postLocations(input.body),
  }),
  defineTool({
    name: "get_organizations",
    description: "Lists all organizations with pagination and optional locations populate.",
    method: "GET",
    path: "/v1/organizations",
    inputSchema: z.object({ ...pagination, include_locations: z.boolean().optional() }).strict(),
    handler: (input, client) => client.getOrganizations(input),
  }),
  defineTool({
    name: "get_organization",
    description: "Fetches one organization by id with optional locations populate.",
    method: "GET",
    path: "/v1/organizations/{id}",
    inputSchema: z.object({ id: resourceId, include_locations: z.boolean().optional() }).strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getOrganization(id, query);
    },
  }),
  defineTool({
    name: "patch_organization",
    description: "Updates an organization's branding, support channels, payment or theme settings.",
    method: "PATCH",
    path: "/v1/organizations/{id}",
    inputSchema: z.object({ id: resourceId, body: organizationPatchSchema }).strict(),
    handler: (input, client) => client.patchOrganization(input.id, input.body),
  }),
  defineTool({
    name: "get_realtime",
    description: "Opens the WebSockets handshake for the realtime feed using a JWT subprotocol.",
    method: "GET",
    path: "/v1/realtime",
    inputSchema: z.object({ sec_websocket_protocol: z.string().min(1).describe("The JWT token to use for auth") }).strict(),
    handler: (input, client) => client.getRealtime(input.sec_websocket_protocol),
  }),
  defineTool({
    name: "get_reservations",
    description: "Lists reservations with pagination and chargestation/organization populates.",
    method: "GET",
    path: "/v1/reservations",
    inputSchema: z.object({ ...pagination, include_chargestation: z.boolean().optional() }).strict(),
    handler: (input, client) => client.getReservations(input),
  }),
  defineTool({
    name: "get_reservation",
    description: "Fetches one reservation with optional chargestation and organization populates.",
    method: "GET",
    path: "/v1/reservations/{id}",
    inputSchema: z
      .object({ id: resourceId, include_chargestation: z.boolean().optional(), include_organization: z.boolean().optional() })
      .strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getReservation(id, query);
    },
  }),
  defineTool({
    name: "update_reservation",
    description: "Updates an existing reservation's connector, evse, driver or end date.",
    method: "PATCH",
    path: "/v1/reservations/{id}",
    inputSchema: z.object({ id: resourceId, body: reservationPatchSchema }).strict(),
    handler: (input, client) => client.updatereservation(input.id, input.body),
  }),
  defineTool({
    name: "get_tokens",
    description: "Lists tokens with pagination and driver/organization populates.",
    method: "GET",
    path: "/v1/tokens",
    inputSchema: z.object({ ...pagination, include_driver: z.boolean().optional() }).strict(),
    handler: (input, client) => client.getTokens(input),
  }),
  defineTool({
    name: "post_tokens",
    description: "Creates a token bound to a driver and channel.",
    method: "POST",
    path: "/v1/tokens",
    inputSchema: z.object({ body: tokenCreateSchema }).strict(),
    handler: (input, client) => client.postTokens(input.body),
  }),
  defineTool({
    name: "delete_token",
    description: "Deletes a token by id.",
    method: "DELETE",
    path: "/v1/tokens/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.deleteToken(input.id),
  }),
  defineTool({
    name: "get_token",
    description: "Fetches one token with optional driver and organization populates.",
    method: "GET",
    path: "/v1/tokens/{id}",
    inputSchema: z
      .object({ id: resourceId, include_driver: z.boolean().optional(), include_organization: z.boolean().optional() })
      .strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getToken(id, query);
    },
  }),
  defineTool({
    name: "patch_token",
    description: "Updates a token's driver, channel, physical id or activation state.",
    method: "PATCH",
    path: "/v1/tokens/{id}",
    inputSchema: z.object({ id: resourceId, body: tokenSchema }).strict(),
    handler: (input, client) => client.patchToken(input.id, input.body),
  }),
  defineTool({
    name: "get_transactions",
    description: "Lists charging transactions filtered by status with full relationship populates.",
    method: "GET",
    path: "/v1/transactions",
    inputSchema: z
      .object({
        ...pagination,
        ...populates,
        status: z.enum(["Started", "Ended"]).optional().describe("Only active or finished transactions"),
      })
      .strict(),
    handler: (input, client) => client.getTransactions(input),
  }),
  defineTool({
    name: "get_transaction",
    description: "Fetches one transaction with full relationship populates.",
    method: "GET",
    path: "/v1/transactions/{id}",
    inputSchema: z.object({ ...pagination, ...populates, id: resourceId }).strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getTransaction(id, query);
    },
  }),
  defineTool({
    name: "get_transaction_cost",
    description: "Computes the cost of a single transaction.",
    method: "GET",
    path: "/v1/transactions/{id}/cost",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getTransactionCost(input.id),
  }),
  defineTool({
    name: "get_vehicles",
    description: "Lists vehicles with pagination and driver/token/organization populates.",
    method: "GET",
    path: "/v1/vehicles",
    inputSchema: z
      .object({
        ...pagination,
        active: z.boolean().optional().describe("Get a list of active vehicles"),
        include_driver: z.boolean().optional(),
        include_token: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => client.getVehicles(input),
  }),
  defineTool({
    name: "get_vehicle",
    description: "Fetches one vehicle with optional driver, token and organization populates.",
    method: "GET",
    path: "/v1/vehicles/{id}",
    inputSchema: z
      .object({
        id: resourceId,
        include_driver: z.boolean().optional(),
        include_token: z.boolean().optional(),
        include_organization: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) => {
      const { id, ...query } = input;
      return client.getVehicle(id, query);
    },
  }),
  defineTool({
    name: "get_vehicle_battery",
    description: "Reads the battery state of a vehicle.",
    method: "GET",
    path: "/v1/vehicles/{id}/battery",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getVehicleBattery(input.id),
  }),
  defineTool({
    name: "get_vehicle_charge",
    description: "Reads the charging state of a vehicle.",
    method: "GET",
    path: "/v1/vehicles/{id}/charge",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getVehicleCharge(input.id),
  }),
  defineTool({
    name: "post_vehicle_charge",
    description: "Starts or stops charging for a vehicle.",
    method: "POST",
    path: "/v1/vehicles/{id}/charge",
    inputSchema: z.object({ id: resourceId, body: z.object({ action: z.enum(["START", "STOP"]) }).strict() }).strict(),
    handler: (input, client) => client.postCharge(input.id, input.body),
  }),
  defineTool({
    name: "get_vehicle_location",
    description: "Reads the last known location of a vehicle.",
    method: "GET",
    path: "/v1/vehicles/{id}/location",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getVehicleLocation(input.id),
  }),
  defineTool({
    name: "get_vehicle_odometer",
    description: "Reads the odometer of a vehicle.",
    method: "GET",
    path: "/v1/vehicles/{id}/odometer",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getVehicleOdometer(input.id),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: EdrvClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
