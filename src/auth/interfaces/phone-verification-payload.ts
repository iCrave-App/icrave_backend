export interface IPhoneVerificationPayload {
  verificationCode: string;
  partPhoneNumber: string;
  phoneNumber: string;
  countryCode: string;
}

export interface IUserPhoneVerifiedEvent {
  userId: string;
}
