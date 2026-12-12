---
name: apisguru-apis-naviplancentral-com-plan-v1-swagger
description: Call the NaviPlan API API (version v1, 64 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-naviplancentral.com-plan-v1-swagger. Use when a task mentions NaviPlan API or operations such as AdvisorsGet, AdvisorsGetByHouseholdidClientid, AdvisorsGetById.
---

# NaviPlan API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NaviPlan API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-naviplancentral.com-plan-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-naviplancentral.com-plan-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://demo.uat.naviplancentral.com/plan`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 64 shown)

- `AdvisorsGet` — `GET /api/Advisors`: Retrieve Advisors
- `AdvisorsGetByHouseholdidClientid` — `GET /api/Advisors/{householdId}/{clientId}`: Retrieve Advisors for a Client
- `AdvisorsGetById` — `GET /api/Advisors/{id}`: Retrieve an Advisor
- `AssumptionsGetByPlanid` — `GET /api/Assumptions`: Retrieve plan assumptions
- `BusinessEntitiesGetByPlanid` — `GET /api/BusinessEntities`: Retrieve business entities
- `BusinessEntitiesGetByIdPlanid` — `GET /api/BusinessEntities/{id}`: Retrieve a business entity
- `CalculationsGetByPlanid` — `GET /api/Calculations/MonteCarlo`: Retrieve Monte Carlo results from standalone calc service
- `DefinedBenefitPensionsGetByPlanid` — `GET /api/DefinedBenefitPensions`: Retrieve defined benefit pensions
- `DefinedBenefitPensionsGetByIdPlanid` — `GET /api/DefinedBenefitPensions/{id}`: Retrieve a definedBenefitPension
- `EulaAccept` — `POST /api/Eula/Accept`: Accepts the EULA
- `FamilyGetByPlanid` — `GET /api/Family`: Retrieve family
- `GoalAdjustmentsGetEducationByIdClientidPlanid` — `GET /api/GoalAdjustments/Education/{id}/Adjustments`: Retrieve the adjustments
- `GoalAdjustmentsPostEducationByIdGoaladjustmentsPlanid` — `POST /api/GoalAdjustments/Education/{id}/Calculations`: Perform calculations
- `GoalAdjustmentsGetGoalSuccessRatesByClientidPlanid` — `GET /api/GoalAdjustments/GoalSuccessRates`: Returns a list of goals with their relevant success rates.
- `GoalAdjustmentsGetMajorPurchaseByIdClientidPlanid` — `GET /api/GoalAdjustments/MajorPurchase/{id}/Adjustments`: Retrieve the adjustments
- `GoalAdjustmentsPostMajorPurchaseByIdGoaladjustmentsPlanid` — `POST /api/GoalAdjustments/MajorPurchase/{id}/Calculations`: Perform calculations
- `GoalAdjustmentsGetGoalAdjustmentRestrictionsByClientidPlanid` — `GET /api/GoalAdjustments/Restrictions`: Returns a list of goal adjustment restrictions.
- `GoalAdjustmentsGetRetirementByClientidPlanid` — `GET /api/GoalAdjustments/Retirement/Adjustments`: Retrieve the adjustments
- `GoalAdjustmentsPostRetirementByGoaladjustmentsPlanid` — `POST /api/GoalAdjustments/Retirement/Calculations`: Perform calculations
- `GoalAdjustmentsGetWhatAreMyOptionsByIdClientidPlanid` — `GET /api/GoalAdjustments/{id}/WhatAreMyOptions`: Returns WAMO values for current goal
- `GoalsGetByPlanid` — `GET /api/Goals`: Retrieve goals
- `GoalsGetByIdPlanid` — `GET /api/Goals/{id}`: Retrieve goals
- `HoldingCompaniesGetByPlanid` — `GET /api/HoldingCompanies`: Retrieve holding companies
- `HoldingCompaniesGetByIdPlanid` — `GET /api/HoldingCompanies/{id}`: Retrieve a holding company
- `HouseholdsGetByHouseholdid` — `GET /api/Households`: Retrieve all Households associated with the user

## Verify

Run `bun test` inside `packages/apisguru-apis-naviplancentral.com-plan-v1-swagger/`.
