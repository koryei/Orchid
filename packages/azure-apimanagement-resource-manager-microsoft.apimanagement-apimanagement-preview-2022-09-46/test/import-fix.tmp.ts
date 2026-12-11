/** Shared fixtures for the Azure API Management product test suites. */
export interface ScopeFixture {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

export interface ProductScopeFixture extends ScopeFixture {
  readonly productId: string;
}

export const SCOPE: ScopeFixture = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "svc-1" };
export const PRODUCT_ID = "prod-1";
export const PRODUCT_SCOPE: ProductScopeFixture = { ...SCOPE, productId: PRODUCT_ID };
export const SERVICE_PATH = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1";
export const PRODUCT_PATH = `${SERVICE_PATH}/products/${PRODUCT_ID}`;
export const PRODUCT = { id: PRODUCT_PATH, name: PRODUCT_ID, properties: { displayName: "Starter" } };
