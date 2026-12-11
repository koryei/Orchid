/** Route rows, part 2 of 3. See part-1.ts for the row format. */
export const ROWS_2 = `POST /auth/init initiateAuthUsingPOST
POST /auth/resendAuthOTP resendAuthMobileOTPUsingPOST
POST /forgot/healthId/aadhaar retrievalHealthIdByAadharUsingPOST
POST /forgot/healthId/aadhaar/generateOtp generateAadharOTPUsingPOST_1
POST /forgot/healthId/mobile retrievalHealthIdByMobileUsingPOST
POST /forgot/healthId/mobile/generateOtp generateMobileOTPUsingPOST
GET /ha/lgd/districts getDistrictsInStateUsingGET q
GET /ha/lgd/states getStatesUsingGET
DELETE /ha/tags deleteTagUsingDELETE b
GET /ha/tags getTagsUsingGET
POST /ha/tags addTagUsingPOST
POST /health/facility/authenticate authenticateHealthFacilityUsingPOST
POST /health/facility/change/password changePasswordUsingPOST
POST /health/facility/createHealthIdWithPreVerified createAadhaarAccountUsingPOST_1
POST /health/facility/generate/password generatePasswordUsingPOST
POST /health/facility/generateOtp generateFacilityOTPUsingPOST
GET /health/facility/getSvgCard generateSvgCardUsingGET_1
POST /health/facility/reset/password resetPasswordUsingPOST
POST /hid/benefit/aadhaar/generateOtp generateAadharOTPUsingPOST_2
POST /hid/benefit/aadhaar/verifyAadharOtp verifyAadharOtpUsingPOST
POST /hid/benefit/aadhaar/verifyBio verifyBioUsingPOST
POST /hid/benefit/createHealthId/demo/auth createHealthIdByDemoAuthUsingPOST
POST /hid/benefit/delink delinkHidBenefitUsingPOST
POST /hid/benefit/link linkHidBenefitUsingPOST
POST /hid/benefit/mobile/createHealthId createHealthIdByMobileUsingPOST`;
