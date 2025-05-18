export enum AgePreferenceType {
  AGE_MATE = 'AGE_MATE',                   // Around the same age (±2 years)
  YOUNGER = 'YOUNGER',                     // Younger than requester (3-8 years younger)
  OLDER = 'OLDER',                         // Older than requester (3-8 years older)
  SLIGHT_DIFFERENCE = 'SLIGHT_DIFFERENCE', // Slight age difference (±5 years)
  ANY = 'ANY',                             // Age is just a number (18+ only)
}