/**
 * The MCP tool table: one row per operation, each carrying its strict Zod
 * input schema and the SDK call it performs. `createMcpTools` in the package
 * turns these rows into tools, so no handler is written out by hand.
 */
import type { z } from "zod";
import type { OrchidClient } from "./client";
import {
  accessPolicyCreateSchema,
  accessPolicySchema,
  accessPolicyUpdateSchema,
  environmentCreateSchema,
  environmentGetSchema,
  environmentSchema,
  environmentUpdateSchema,
  eventSourceCreateSchema,
  eventSourceSchema,
  eventSourceUpdateSchema,
  providerSchema,
  referenceDataSetCreateSchema,
  referenceDataSetSchema,
  referenceDataSetUpdateSchema,
  subscriptionSchema,
} from "./schemas";

/** One row of the tool table. */
export interface ToolRow {
  /** snake_case tool name. */
  readonly name: string;
  /** One-sentence description of the operation. */
  readonly description: string;
  /** OpenAPI operation id, which also yields the HTTP method and path. */
  readonly operationId: string;
  /** Strict Zod schema of the tool input. */
  readonly schema: z.ZodTypeAny;
  /** Run the operation against a client. */
  readonly run: (client: OrchidClient, input: unknown) => Promise<unknown>;
}

interface RowSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

function row<Schema extends z.ZodTypeAny>(spec: RowSpec<Schema>): ToolRow {
  return {
    name: spec.name,
    description: spec.description,
    operationId: spec.operationId,
    schema: spec.schema,
    run: (client, input) => spec.execute(client, spec.schema.parse(input)),
  };
}

/** Environment path parameters of a parsed tool input. */
function env(parsed: { resourceGroupName: string; environmentName: string }): {
  resourceGroupName: string;
  environmentName: string;
} {
  return { resourceGroupName: parsed.resourceGroupName, environmentName: parsed.environmentName };
}

/** Every tool of the Time Series Insights management API, in table order. */
export const TOOL_ROWS: readonly ToolRow[] = [
  row({
    name: "operations_list",
    description: "Lists all of the available Time Series Insights related operations.",
    operationId: "Operations_List",
    schema: providerSchema,
    execute: (client, p) => client.listOperations({ apiVersion: p.apiVersion }),
  }),
  row({
    name: "environments_list_by_subscription",
    description: "Lists all the available environments within a subscription, irrespective of resource groups.",
    operationId: "Environments_ListBySubscription",
    schema: subscriptionSchema,
    execute: (client, p) => client.listEnvironmentsBySubscription({ apiVersion: p.apiVersion }),
  }),
  row({
    name: "environments_list_by_resource_group",
    description: "Lists all the available environments within the specified resource group.",
    operationId: "Environments_ListByResourceGroup",
    schema: environmentSchema.omit({ environmentName: true }),
    execute: (client, p) =>
      client.listEnvironmentsByResourceGroup(p.resourceGroupName, { apiVersion: p.apiVersion }),
  }),
  row({
    name: "environments_get",
    description: "Gets the environment with the specified name in the specified subscription and resource group.",
    operationId: "Environments_Get",
    schema: environmentGetSchema,
    execute: (client, p) => client.getEnvironment(env(p), p.expand, { apiVersion: p.apiVersion }),
  }),
  row({
    name: "environments_create_or_update",
    description: "Creates or updates an environment in the specified subscription and resource group.",
    operationId: "Environments_CreateOrUpdate",
    schema: environmentCreateSchema,
    execute: (client, p) => client.createOrUpdateEnvironment(env(p), p.environment, { apiVersion: p.apiVersion }),
  }),
  row({
    name: "environments_update",
    description: "Updates the environment with the specified name in the specified subscription and resource group.",
    operationId: "Environments_Update",
    schema: environmentUpdateSchema,
    execute: (client, p) => client.updateEnvironment(env(p), p.parameters, { apiVersion: p.apiVersion }),
  }),
  row({
    name: "environments_delete",
    description: "Deletes the environment with the specified name in the specified subscription and resource group.",
    operationId: "Environments_Delete",
    schema: environmentSchema,
    execute: async (client, p) => {
      await client.deleteEnvironment(env(p), { apiVersion: p.apiVersion });
      return null;
    },
  }),
  row({
    name: "access_policies_list_by_environment",
    description: "Lists all the available access policies associated with the environment.",
    operationId: "AccessPolicies_ListByEnvironment",
    schema: environmentSchema,
    execute: (client, p) => client.listAccessPolicies(env(p), { apiVersion: p.apiVersion }),
  }),
  row({
    name: "access_policies_get",
    description: "Gets the access policy with the specified name in the specified environment.",
    operationId: "AccessPolicies_Get",
    schema: accessPolicySchema,
    execute: (client, p) =>
      client.getAccessPolicy({ ...env(p), accessPolicyName: p.accessPolicyName }, { apiVersion: p.apiVersion }),
  }),
  row({
    name: "access_policies_create_or_update",
    description: "Creates or updates an access policy in the specified environment.",
    operationId: "AccessPolicies_CreateOrUpdate",
    schema: accessPolicyCreateSchema,
    execute: (client, p) =>
      client.createOrUpdateAccessPolicy(
        { ...env(p), accessPolicyName: p.accessPolicyName },
        p.parameters,
        { apiVersion: p.apiVersion }
      ),
  }),
  row({
    name: "access_policies_update",
    description: "Updates the access policy with the specified name in the specified environment.",
    operationId: "AccessPolicies_Update",
    schema: accessPolicyUpdateSchema,
    execute: (client, p) =>
      client.updateAccessPolicy({ ...env(p), accessPolicyName: p.accessPolicyName }, p.parameters, {
        apiVersion: p.apiVersion,
      }),
  }),
  row({
    name: "access_policies_delete",
    description: "Deletes the access policy with the specified name in the specified environment.",
    operationId: "AccessPolicies_Delete",
    schema: accessPolicySchema,
    execute: async (client, p) => {
      await client.deleteAccessPolicy({ ...env(p), accessPolicyName: p.accessPolicyName }, {
        apiVersion: p.apiVersion,
      });
      return null;
    },
  }),
  row({
    name: "event_sources_list_by_environment",
    description: "Lists all the available event sources associated with the environment.",
    operationId: "EventSources_ListByEnvironment",
    schema: environmentSchema,
    execute: (client, p) => client.listEventSources(env(p), { apiVersion: p.apiVersion }),
  }),
  row({
    name: "event_sources_get",
    description: "Gets the event source with the specified name in the specified environment.",
    operationId: "EventSources_Get",
    schema: eventSourceSchema,
    execute: (client, p) =>
      client.getEventSource({ ...env(p), eventSourceName: p.eventSourceName }, { apiVersion: p.apiVersion }),
  }),
  row({
    name: "event_sources_create_or_update",
    description: "Creates or updates an event source under the specified environment.",
    operationId: "EventSources_CreateOrUpdate",
    schema: eventSourceCreateSchema,
    execute: (client, p) =>
      client.createOrUpdateEventSource({ ...env(p), eventSourceName: p.eventSourceName }, p.eventSource, {
        apiVersion: p.apiVersion,
      }),
  }),
  row({
    name: "event_sources_update",
    description: "Updates the event source with the specified name in the specified environment.",
    operationId: "EventSources_Update",
    schema: eventSourceUpdateSchema,
    execute: (client, p) =>
      client.updateEventSource({ ...env(p), eventSourceName: p.eventSourceName }, p.parameters, {
        apiVersion: p.apiVersion,
      }),
  }),
  row({
    name: "event_sources_delete",
    description: "Deletes the event source with the specified name in the specified environment.",
    operationId: "EventSources_Delete",
    schema: eventSourceSchema,
    execute: async (client, p) => {
      await client.deleteEventSource({ ...env(p), eventSourceName: p.eventSourceName }, {
        apiVersion: p.apiVersion,
      });
      return null;
    },
  }),
  row({
    name: "reference_data_sets_list_by_environment",
    description: "Lists all the available reference data sets associated with the environment.",
    operationId: "ReferenceDataSets_ListByEnvironment",
    schema: environmentSchema,
    execute: (client, p) => client.listReferenceDataSets(env(p), { apiVersion: p.apiVersion }),
  }),
  row({
    name: "reference_data_sets_get",
    description: "Gets the reference data set with the specified name in the specified environment.",
    operationId: "ReferenceDataSets_Get",
    schema: referenceDataSetSchema,
    execute: (client, p) =>
      client.getReferenceDataSet(
        { ...env(p), referenceDataSetName: p.referenceDataSetName },
        { apiVersion: p.apiVersion }
      ),
  }),
  row({
    name: "reference_data_sets_create_or_update",
    description: "Creates or updates a reference data set in the specified environment.",
    operationId: "ReferenceDataSets_CreateOrUpdate",
    schema: referenceDataSetCreateSchema,
    execute: (client, p) =>
      client.createOrUpdateReferenceDataSet(
        { ...env(p), referenceDataSetName: p.referenceDataSetName },
        p.parameters,
        { apiVersion: p.apiVersion }
      ),
  }),
  row({
    name: "reference_data_sets_update",
    description: "Updates the reference data set with the specified name in the specified environment.",
    operationId: "ReferenceDataSets_Update",
    schema: referenceDataSetUpdateSchema,
    execute: (client, p) =>
      client.updateReferenceDataSet(
        { ...env(p), referenceDataSetName: p.referenceDataSetName },
        p.parameters,
        { apiVersion: p.apiVersion }
      ),
  }),
  row({
    name: "reference_data_sets_delete",
    description: "Deletes the reference data set with the specified name in the specified environment.",
    operationId: "ReferenceDataSets_Delete",
    schema: referenceDataSetSchema,
    execute: async (client, p) => {
      await client.deleteReferenceDataSet({ ...env(p), referenceDataSetName: p.referenceDataSetName }, {
        apiVersion: p.apiVersion,
      });
      return null;
    },
  }),
];
