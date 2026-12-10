/** Path-parameter shapes shared by the Virtual Router operations. */
export interface RouterPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly virtualRouterName: string;
}

/** Path-parameter shape for Virtual Router peering operations. */
export interface PeeringPathParams extends RouterPathParams {
  readonly peeringName: string;
}

/** Narrows a router-scoped argument bag down to its path parameters. */
export function routerParams(args: RouterPathParams): Record<string, string> {
  return {
    subscriptionId: args.subscriptionId,
    resourceGroupName: args.resourceGroupName,
    virtualRouterName: args.virtualRouterName,
  };
}

/** Narrows a peering-scoped argument bag down to its path parameters. */
export function peeringParams(args: PeeringPathParams): Record<string, string> {
  return { ...routerParams(args), peeringName: args.peeringName };
}
