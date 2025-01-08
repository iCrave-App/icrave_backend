export interface IChatProvider {
  generateToken(): Promise<void>;
  sendMessage(): Promise<void>;
  editMessage(): Promise<void>;
  setUserAttribute(): Promise<void>;
}