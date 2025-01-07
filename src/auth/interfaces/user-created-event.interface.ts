export interface IUserCreatedEvent {
  email: string;
  userId: string;
  name: string;
  otp: string;
  authType: string;
}
