/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Management API
 * (`apisguru-apis-azure.com-containerregistry-2017-10-01-swagger`).
 *
 * The transport and the endpoint table live in `@factory/core`; this package
 * contributes the typed method surface built from that table.
 */
import {
  BaseClient,
  type ClientOptions,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/transport";
import { pathArgs } from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/registry";
import {
  renderPath,
  rowArguments,
} from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/dispatch";
import type * as M from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/models";
import { ROWS, type Row } from "./table";

export { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/transport";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/transport";
export { SDK_ENDPOINTS } from "./table";

/** Per-call options alias. */
type Opt = RequestOptions;

/** Typed method surface installed from the endpoint table. */
export interface RegistrySdk {
  listOperations(options?: Opt): Promise<M.OperationListResult>;
  checkNameAvailability(body: M.RegistryNameCheckRequest, subscriptionId?: string, options?: Opt): Promise<M.RegistryNameStatus>;
  listRegistries(subscriptionId?: string, options?: Opt): Promise<M.RegistryListResult>;
  listRegistriesByResourceGroup(resourceGroupName: string, subscriptionId?: string, options?: Opt): Promise<M.RegistryListResult>;
  deleteRegistry(resourceGroupName: string, registryName: string, subscriptionId?: string, options?: Opt): Promise<void>;
  getRegistry(resourceGroupName: string, registryName: string, subscriptionId?: string, options?: Opt): Promise<M.Registry>;
  updateRegistry(resourceGroupName: string, registryName: string, body: M.RegistryUpdateParameters, subscriptionId?: string, options?: Opt): Promise<M.Registry>;
  createRegistry(resourceGroupName: string, registryName: string, body: M.Registry, subscriptionId?: string, options?: Opt): Promise<M.Registry>;
  importImage(resourceGroupName: string, registryName: string, body: M.ImportImageParameters, subscriptionId?: string, options?: Opt): Promise<void>;
  listCredentials(resourceGroupName: string, registryName: string, subscriptionId?: string, options?: Opt): Promise<M.RegistryListCredentialsResult>;
  listPolicies(resourceGroupName: string, registryName: string, subscriptionId?: string, options?: Opt): Promise<M.RegistryPolicies>;
  listUsages(resourceGroupName: string, registryName: string, subscriptionId?: string, options?: Opt): Promise<M.RegistryUsageListResult>;
  regenerateCredential(resourceGroupName: string, registryName: string, body: M.RegenerateCredentialParameters, subscriptionId?: string, options?: Opt): Promise<M.RegistryListCredentialsResult>;
  updatePolicies(resourceGroupName: string, registryName: string, body: M.RegistryPolicies, subscriptionId?: string, options?: Opt): Promise<M.RegistryPolicies>;
  listReplications(resourceGroupName: string, registryName: string, subscriptionId?: string, options?: Opt): Promise<M.ReplicationListResult>;
  getReplication(resourceGroupName: string, registryName: string, replicationName: string, subscriptionId?: string, options?: Opt): Promise<M.Replication>;
  createReplication(resourceGroupName: string, registryName: string, replicationName: string, body: M.Replication, subscriptionId?: string, options?: Opt): Promise<M.Replication>;
  updateReplication(resourceGroupName: string, registryName: string, replicationName: string, body: M.ReplicationUpdateParameters, subscriptionId?: string, options?: Opt): Promise<M.Replication>;
  deleteReplication(resourceGroupName: string, registryName: string, replicationName: string, subscriptionId?: string, options?: Opt): Promise<void>;
  listWebhooks(resourceGroupName: string, registryName: string, subscriptionId?: string, options?: Opt): Promise<M.WebhookListResult>;
  getWebhook(resourceGroupName: string, registryName: string, webhookName: string, subscriptionId?: string, options?: Opt): Promise<M.Webhook>;
  createWebhook(resourceGroupName: string, registryName: string, webhookName: string, body: M.WebhookCreateParameters, subscriptionId?: string, options?: Opt): Promise<M.Webhook>;
  updateWebhook(resourceGroupName: string, registryName: string, webhookName: string, body: M.WebhookUpdateParameters, subscriptionId?: string, options?: Opt): Promise<M.Webhook>;
  deleteWebhook(resourceGroupName: string, registryName: string, webhookName: string, subscriptionId?: string, options?: Opt): Promise<void>;
  getCallbackConfig(resourceGroupName: string, registryName: string, webhookName: string, subscriptionId?: string, options?: Opt): Promise<M.CallbackConfig>;
  listEvents(resourceGroupName: string, registryName: string, webhookName: string, subscriptionId?: string, options?: Opt): Promise<M.EventListResult>;
  pingWebhook(resourceGroupName: string, registryName: string, webhookName: string, subscriptionId?: string, options?: Opt): Promise<M.EventInfo>;
}

type Method = (...args: unknown[]) => Promise<unknown>;

/** Installs one method per table row on a client instance. */
export function installMethods(
  target: Record<string, Method>,
  dispatch: (row: Row, args: readonly unknown[]) => Promise<unknown>
): void {
  for (const row of ROWS) {
    target[row.call] = (...args: unknown[]) => dispatch(row, args);
  }
}

/**
 * Typed client for the Azure Container Registry Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const registries = await client.listRegistries();
 */
export interface OrchidClient extends RegistrySdk {}
export class OrchidClient extends BaseClient {
  constructor(options: ClientOptions = {}) {
    super(options);
    installMethods(this as unknown as Record<string, Method>, (row, args) => this.dispatch(row, args));
  }

  /** Resolves one table row into an HTTP request and sends it. */
  async dispatch(row: Row, args: readonly unknown[]): Promise<unknown> {
    const parsed = rowArguments(row, args);
    const subscription = pathArgs(row.path).hasSubscription ? this.subscription(parsed.subscriptionId) : "";
    const path = renderPath(row.path, subscription, parsed.values);
    return this.send(row.method, path, {}, parsed.body, parsed.options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
