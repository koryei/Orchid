/** Route rows, part 3 of 3. See part-1.ts for the row format. */
export const ROWS_3 = `POST /hid/benefit/mobile/generateOtp generateMobileOtpUsingPOST
POST /hid/benefit/notify/benefit notifyBenefitUsingPOST
POST /hid/benefit/search/aadhaar findByAadharUsingPOST
POST /hid/benefit/search/healthIdNumber findByHealthIdUsingPOST
POST /hid/benefit/update/mobile updateMobileInformationUsingPOST
POST /hid/benefit/update/profile updateAccountInformationUsingPOST_1
POST /hid/benefit/update/status updateStatusUsingPOST
POST /registration/aadhaar/createHealthIdWithAadhaarOtp verifyAadharOTPUsingPOST
POST /registration/aadhaar/createHealthIdWithPreVerified createAadhaarAccountUsingPOST
POST /registration/aadhaar/generateMobileOTP generateMobileOTPForTxnUsingPOST
POST /registration/aadhaar/generateOtp generateAadharOTPUsingPOST
POST /registration/aadhaar/resendAadhaarOtp resendAadharOTPUsingPOST
POST /registration/aadhaar/search/aadhar getHealthIdNumbersByAadharUsingPOST
POST /registration/aadhaar/verifyBio verifyAadharBioUsingPOST
POST /registration/aadhaar/verifyMobileOTP verifyMobileOTPForTxnUsingPOST
POST /registration/aadhaar/verifyOTP verifyAadharOTPOnlyUsingPOST
POST /registration/mobile/createHealthId verifyUserViaMobileUsingPOST
POST /registration/mobile/generateOtp generateMobileOTPUsingPOST_1
POST /registration/mobile/resendOtp resentOtpUsingPOST
POST /registration/mobile/verifyOtp verifyMobileOTPUsingPOST
POST /search/existsByHealthId searchUserByUseridUsingPOST
POST /search/searchByHealthId searchUserByAccountUsingPOST
POST /search/searchByMobile searchUserByMobileUsingPOST`;
