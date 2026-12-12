/**
 * Generated client of the Azure Virtual Network Gateway API: the shared
 * transport plus one dispatch method per row of the operation table.
 */
import type { ApiMethods, OperationMethod } from "./api-methods";
import { OPERATIONS } from "./endpoints";
import { Transport } from "./transport";
import type { ClientOptions } from "./types";

/**
 * Typed client for the Azure Virtual Network Gateway management API.
 *
 * @example
 * const client = new VirtualNetworkGatewayClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.listVirtualNetworkGateways(subscriptionId, "rg1");
 */
export class VirtualNetworkGatewayClient extends Transport {
  constructor(options: ClientOptions = {}) {
    super(options);
    const surface = this as unknown as Record<string, OperationMethod>;
    for (const operation of OPERATIONS) {
      const slots = operation.path.split("{").length - 1;
      surface[operation.operationId] = (...args: unknown[]) =>
        this.dispatch(operation.method, operation.path, operation.arg, args, slots);
    }
  }
}

/** Typed surface: one callable per OpenAPI operation. */
export interface VirtualNetworkGatewayClient extends ApiMethods {}

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
