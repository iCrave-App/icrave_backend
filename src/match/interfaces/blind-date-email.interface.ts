export interface IBlindDateBaseEmail {
  email: string;
  name: string;
  partnerName: string;
}

export interface IBlindDateConfirmationEmail extends IBlindDateBaseEmail {
  date: string;
  venue: string;
  address: string;
}

export interface IBlindDateReminderEmail extends IBlindDateBaseEmail {
  date: string;
  venue: string;
  address: string;
}

export interface IBlindDateCancelledEmail extends IBlindDateBaseEmail {}

export interface IBlindDatePotentialMatchEvent {
  blindDateRequestId: string;
}
