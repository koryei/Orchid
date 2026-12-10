import type { PipelineTemplateResourceListResult } from "../src/client";

export const PIPELINE_TEMPLATES_PATH = "/providers/microsoft.visualstudio/pipelineTemplates";

export const PIPELINE_TEMPLATES: PipelineTemplateResourceListResult = {
  value: [
    {
      id: "ms-portal-extension-nodejsAppOnWindowsWebApp",
      description: "Template to configure CI/CD pipeline for deploying Nodejs application to Azure windows app service",
      inputs: [
        { id: "webAppName", type: "String", description: "Name of the app service" },
        {
          id: "servicePlanTier",
          type: "String",
          description: "Pricing tier to use for creating app service plan.",
          possibleValues: [
            { displayValue: "P1 Premium (1 Core, 1.75 GB RAM)", value: "P1 Premium" },
            { displayValue: "S1 Standard (1 Core, 1.75 GB RAM)", value: "S1 Standard" },
          ],
        },
        { id: "azureAuth", type: "Authorization", description: "SPN details for authorization" },
      ],
    },
    {
      id: "ms-portal-extension-dotnetAppOnWindowsWebApp",
      description: "Template to configure CI/CD pipeline for deploying ASP.NET application to Azure windows app service",
      inputs: [{ id: "webAppName", type: "String", description: "Name of the app service" }],
    },
  ],
};
