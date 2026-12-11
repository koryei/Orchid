/** Shared path prefixes of the DevTest Labs resource provider. */
export const SUBP = "/subscriptions/{subscriptionId}";
export const RGP = "/resourceGroups/{resourceGroupName}";
export const LAB = `${SUBP}${RGP}/providers/Microsoft.DevTestLab/labs`;
export const LABUSER = `${LAB}/{labName}/users/{userName}`;
