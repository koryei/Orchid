import type { EmailTemplateCollection, EmailTemplateContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  list: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates",
  item: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}",
} as const;

export const TEMPLATE_PATH = `${SERVICE_BASE}/templates/accountClosedDeveloper`;

export const TEMPLATE: EmailTemplateContract = {
  id: TEMPLATE_PATH,
  name: "accountClosedDeveloper",
  type: "Microsoft.ApiManagement/service/templates",
  properties: {
    subject: "Your subscription has been closed",
    body: "Your subscription with {{companyName}} has been closed.",
    title: "Subscription closed",
    description: "Developer portal notification sent when a subscription is closed.",
    isDefault: true,
    parameters: [{ name: "companyName", title: "Company name", description: "Name of the company" }],
  },
};

export const TEMPLATE_COLLECTION: EmailTemplateCollection = {
  value: [TEMPLATE],
  nextLink: "",
};

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;

export const TEMPLATE_PARAMS = { ...SERVICE, templateName: "accountClosedDeveloper" } as const;
