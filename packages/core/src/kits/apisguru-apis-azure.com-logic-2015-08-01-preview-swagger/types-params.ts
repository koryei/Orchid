/** Path parameter bag shared by the resource-group scoped operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters of the integration account operations. */
export interface IntegrationAccountParams extends ResourceGroupParams {
  integrationAccountName: string;
}
