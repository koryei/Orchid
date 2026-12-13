---
name: apisguru-apis-amazonaws-com-servicecatalog-2015-12-10-openapi
description: Call the AWS Service Catalog API (version 2015-12-10, 90 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-servicecatalog-2015-12-10-openapi. Use when a task mentions AWS Service Catalog or operations such as AcceptPortfolioShare, AssociateBudgetWithResource, AssociatePrincipalWithPortfolio.
---

# AWS Service Catalog

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Service Catalog API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-servicecatalog-2015-12-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-servicecatalog-2015-12-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://servicecatalog.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 90 shown)

- `AcceptPortfolioShare` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.AcceptPortfolioShare`: Accepts an offer to share the specified portfolio.
- `AssociateBudgetWithResource` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.AssociateBudgetWithResource`: Associates the specified budget with the specified resource.
- `AssociatePrincipalWithPortfolio` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.AssociatePrincipalWithPortfolio`: Associates the specified principal ARN with the specified portfolio.
- `AssociateProductWithPortfolio` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.AssociateProductWithPortfolio`: Associates the specified product with the specified portfolio.
- `AssociateServiceActionWithProvisioningArtifact` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.AssociateServiceActionWithProvisioningArtifact`: Associates a self-service action with a provisioning artifact.
- `AssociateTagOptionWithResource` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.AssociateTagOptionWithResource`: Associate the specified TagOption with the specified portfolio or product.
- `BatchAssociateServiceActionWithProvisioningArtifact` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.BatchAssociateServiceActionWithProvisioningArtifact`: Associates multiple self-service actions with provisioning artifacts.
- `BatchDisassociateServiceActionFromProvisioningArtifact` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.BatchDisassociateServiceActionFromProvisioningArtifact`: Disassociates a batch of self-service actions from the specified provisioning artifact.
- `CopyProduct` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CopyProduct`: Copies the specified source product to the specified target product or a new product.
- `CreateConstraint` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreateConstraint`: Creates a constraint.
- `CreatePortfolio` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreatePortfolio`: Creates a portfolio.
- `CreatePortfolioShare` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreatePortfolioShare`: Shares the specified portfolio with the specified account or organization node.
- `CreateProduct` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreateProduct`: Creates a product.
- `CreateProvisionedProductPlan` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreateProvisionedProductPlan`: Creates a plan.
- `CreateProvisioningArtifact` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreateProvisioningArtifact`: Creates a provisioning artifact (also known as a version) for the specified product.
- `CreateServiceAction` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreateServiceAction`: Creates a self-service action.
- `CreateTagOption` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.CreateTagOption`: Creates a TagOption.
- `DeleteConstraint` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeleteConstraint`: Deletes the specified constraint.
- `DeletePortfolio` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeletePortfolio`: Deletes the specified portfolio.
- `DeletePortfolioShare` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeletePortfolioShare`: Stops sharing the specified portfolio with the specified account or organization node.
- `DeleteProduct` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeleteProduct`: Deletes the specified product.
- `DeleteProvisionedProductPlan` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeleteProvisionedProductPlan`: Deletes the specified plan.
- `DeleteProvisioningArtifact` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeleteProvisioningArtifact`: Deletes the specified provisioning artifact (also known as a version) for the specified product.
- `DeleteServiceAction` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeleteServiceAction`: Deletes a self-service action.
- `DeleteTagOption` — `POST /#X-Amz-Target=AWS242ServiceCatalogService.DeleteTagOption`: Deletes the specified TagOption.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-servicecatalog-2015-12-10-openapi/`.
