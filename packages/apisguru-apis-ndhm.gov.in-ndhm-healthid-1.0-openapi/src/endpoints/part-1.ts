/**
 * Route rows, part 1 of 3.
 *
 * Each line is one OpenAPI operation: `"<METHOD> <path> <operationId> [kind]"`.
 * The `/v1` path prefix is shared by every operation and re-added when the
 * rows are decoded. The SDK method name is derived from the operationId.
 *
 * `kind` marks exceptions to the default rule (POST carries a JSON body,
 * every other verb takes options only): `b` forces a JSON body, `q` forwards
 * a query value.
 */
export const ROWS_1 = `POST /account/aadhaar/generateOTP generatereKycAadharOTPUsingPOST
POST /account/aadhaar/verifyOTP verifyAadharOTPOnlyUsingPOST_1
GET /account/benefits getBenefitsUsingGET
POST /account/change/passwd/byAadhaar changePasswordViaAadharUsingPOST
POST /account/change/passwd/byMobile changePasswordViaMobileUsingPOST
GET /account/change/passwd/generateAadhaarOTP generateAadharOTPUsingGET
GET /account/change/passwd/generateMobileOTP generateMobileOTPUsingGET
POST /account/change/password changePasswordViaUsingPOST
GET /account/getCard generateCardUsingGET
GET /account/getPngCard generatePngCardUsingGET
GET /account/getSvgCard generateSvgCardUsingGET
DELETE /account/profile deleteAccountUsingDELETE
GET /account/profile getAccountInformationUsingGET
POST /account/profile updateAccountInformationUsingPOST
GET /account/qrCode getQrCodeUsingGET
POST /account/token validateTokenUsingPOST
POST /auth/authPassword authenticateWithPasswordUsingPOST
POST /auth/authWithMobile authenticateUserUsingPOST
POST /auth/authWithMobileToken authWithMobileTokenUsingPOST
GET /auth/cert certUsingGET
POST /auth/confirmWithAadhaarBio confirmWithAadhaarBioUsingPOST
POST /auth/confirmWithAadhaarOtp confirmWithAadhaarOtpUsingPOST
POST /auth/confirmWithDemographics confirmWithDemographicsUsingPOST
POST /auth/confirmWithMobileOTP confirmWithMobileUsingPOST
POST /auth/confirmWithPassword authAccountPasswordRequestUsingPOST`;
