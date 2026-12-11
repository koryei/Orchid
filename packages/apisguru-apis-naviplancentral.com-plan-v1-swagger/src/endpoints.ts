/**
 * Table of every OpenAPI operation of the NaviPlan API.
 *
 * One short row per endpoint keeps the SDK, the MCP tool catalogue and the
 * generated Zod schemas in sync without hand-written per-operation code.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/Advisors", operationId: "Advisors_Get" },
  { method: "GET", path: "/api/Advisors/{householdId}/{clientId}", operationId: "Advisors_GetByHouseholdidClientid" },
  { method: "GET", path: "/api/Advisors/{id}", operationId: "Advisors_GetById" },
  { method: "GET", path: "/api/Assumptions", operationId: "Assumptions_GetByPlanid" },
  { method: "GET", path: "/api/BusinessEntities", operationId: "BusinessEntities_GetByPlanid" },
  { method: "GET", path: "/api/BusinessEntities/{id}", operationId: "BusinessEntities_GetByIdPlanid" },
  { method: "GET", path: "/api/Calculations/MonteCarlo", operationId: "Calculations_GetByPlanid" },
  { method: "GET", path: "/api/DefinedBenefitPensions", operationId: "DefinedBenefitPensions_GetByPlanid" },
  { method: "GET", path: "/api/DefinedBenefitPensions/{id}", operationId: "DefinedBenefitPensions_GetByIdPlanid" },
  { method: "POST", path: "/api/Eula/Accept", operationId: "Eula_Accept" },
  { method: "GET", path: "/api/Family", operationId: "Family_GetByPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/Education/{id}/Adjustments", operationId: "GoalAdjustments_GetEducationByIdClientidPlanid" },
  { method: "POST", path: "/api/GoalAdjustments/Education/{id}/Calculations", operationId: "GoalAdjustments_PostEducationByIdGoaladjustmentsPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/GoalSuccessRates", operationId: "GoalAdjustments_GetGoalSuccessRatesByClientidPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/MajorPurchase/{id}/Adjustments", operationId: "GoalAdjustments_GetMajorPurchaseByIdClientidPlanid" },
  { method: "POST", path: "/api/GoalAdjustments/MajorPurchase/{id}/Calculations", operationId: "GoalAdjustments_PostMajorPurchaseByIdGoaladjustmentsPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/Restrictions", operationId: "GoalAdjustments_GetGoalAdjustmentRestrictionsByClientidPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/Retirement/Adjustments", operationId: "GoalAdjustments_GetRetirementByClientidPlanid" },
  { method: "POST", path: "/api/GoalAdjustments/Retirement/Calculations", operationId: "GoalAdjustments_PostRetirementByGoaladjustmentsPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/{id}/WhatAreMyOptions", operationId: "GoalAdjustments_GetWhatAreMyOptionsByIdClientidPlanid" },
  { method: "GET", path: "/api/Goals", operationId: "Goals_GetByPlanid" },
  { method: "GET", path: "/api/Goals/{id}", operationId: "Goals_GetByIdPlanid" },
  { method: "GET", path: "/api/HoldingCompanies", operationId: "HoldingCompanies_GetByPlanid" },
  { method: "GET", path: "/api/HoldingCompanies/{id}", operationId: "HoldingCompanies_GetByIdPlanid" },
  { method: "GET", path: "/api/Households", operationId: "Households_GetByHouseholdid" },
  { method: "GET", path: "/api/Liabilities", operationId: "Liabilities_GetByPlanid" },
  { method: "GET", path: "/api/Liabilities/{id}", operationId: "Liabilities_GetByIdPlanid" },
  { method: "GET", path: "/api/LifestyleAssets", operationId: "LifestyleAssets_GetByPlanid" },
  { method: "GET", path: "/api/LifestyleAssets/{id}", operationId: "LifestyleAssets_GetByIdPlanid" },
  { method: "GET", path: "/api/LivePlan/Goals", operationId: "LivePlan_GetGoalsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Goals/Funding", operationId: "LivePlan_GetGoalFundingListByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Goals/{id}/WhatAreMyOptions", operationId: "LivePlan_GetWhatAreMyOptionsByIdClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/Accounts", operationId: "LivePlan_GetAccountsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/Liabilities", operationId: "LivePlan_GetLiabilitiesByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/LifestyleAssets", operationId: "LivePlan_GetLifestyleAssetsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/RealEstate", operationId: "LivePlan_GetRealEstateAssetsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Projections/NetWorth", operationId: "LivePlan_GetProjectedNetWorthByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Projections/{id}/NeedsVsAbilities", operationId: "LivePlan_GetProjectedNeedsVsAbilitiesByIdClientidPlanid" },
  { method: "GET", path: "/api/NetWorth", operationId: "NetWorth_GetByPlanid" },
  { method: "POST", path: "/api/Password/HasUserSetPassword", operationId: "Password_HasUserSetPassword" },
  { method: "GET", path: "/api/Password/PasswordRequirements", operationId: "Password_PasswordRequirements" },
  { method: "POST", path: "/api/Password/Reset", operationId: "Password_ResetByModel" },
  { method: "POST", path: "/api/Password/Set", operationId: "Password_SetByModel" },
  { method: "GET", path: "/api/PlanInformation", operationId: "PlanInformation_GetByPlanid" },
  { method: "GET", path: "/api/PlanStatuses", operationId: "PlanStatuses_GetByPlanid" },
  { method: "GET", path: "/api/PortfolioAccounts", operationId: "PortfolioAccounts_GetByPlanid" },
  { method: "GET", path: "/api/PortfolioAccounts/{id}", operationId: "PortfolioAccounts_GetByIdPlanid" },
  { method: "GET", path: "/api/ProjectedAnnualSummary", operationId: "ProjectedAnnualSummary_GetByPlanid" },
  { method: "GET", path: "/api/ProjectedAnnualSummary/{id}", operationId: "ProjectedAnnualSummary_GetByIdPlanid" },
  { method: "GET", path: "/api/ProjectedCashFlow", operationId: "ProjectedCashFlow_GetByPlanid" },
  { method: "GET", path: "/api/ProjectedCashFlow/{id}", operationId: "ProjectedCashFlow_GetByIdPlanid" },
  { method: "GET", path: "/api/ProjectedGoals/AssetsFundingGoals", operationId: "ProjectedGoals_GetAssetsFundingGoalsByPlanid" },
  { method: "GET", path: "/api/ProjectedGoals/NeedsVsAbilities", operationId: "ProjectedGoals_GetNeedsVsAbilitiesByPlanid" },
  { method: "GET", path: "/api/ProjectedNetWorth", operationId: "ProjectedNetWorth_GetByPlanid" },
  { method: "GET", path: "/api/ProjectedNetWorth/{id}", operationId: "ProjectedNetWorth_GetByIdPlanid" },
  { method: "GET", path: "/api/RestrictedStocks", operationId: "RestrictedStocks_GetByPlanid" },
  { method: "GET", path: "/api/RestrictedStocks/{id}", operationId: "RestrictedStocks_GetByIdPlanid" },
  { method: "GET", path: "/api/ServiceInformation/Statistics", operationId: "ServiceInformation_Statistics" },
  { method: "GET", path: "/api/StockOptions", operationId: "StockOptions_GetByPlanid" },
  { method: "GET", path: "/api/StockOptions/{id}", operationId: "StockOptions_GetByIdPlanid" },
  { method: "POST", path: "/api/auth/Login", operationId: "Auth_LoginByModel" },
  { method: "GET", path: "/api/auth/LoginConfiguration", operationId: "Auth_PasswordRequirements" },
  { method: "POST", path: "/api/auth/Logout", operationId: "Auth_Logout" },
  { method: "POST", path: "/api/auth/ResumeSession", operationId: "Auth_ResumeSession" },
];
