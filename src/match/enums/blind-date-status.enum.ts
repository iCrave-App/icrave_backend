export enum BlindDateStatus {
  PENDING = 'PENDING',                     // Initial request state
  MATCHES_SUGGESTED = 'MATCHES_SUGGESTED', // Potential matches found
  MATCH_SELECTED = 'MATCH_SELECTED',       // Requester selected a match
  MATCH_ACCEPTED = 'MATCH_ACCEPTED',       // Match accepted the request
  MATCH_DECLINED = 'MATCH_DECLINED',       // Match declined the request
  PLANNING = 'PLANNING',                   // Planning date details
  CONFIRMED = 'CONFIRMED',                 // Date details confirmed
  COMPLETED = 'COMPLETED',                 // Date happened and rated
  CANCELLED = 'CANCELLED',                   // Date was canceled
  EXPIRED = 'EXPIRED',                     // Request expired (no response)
  NEEDS_REVIEW = 'NEEDS_REVIEW',            // Needs admin intervention
  DETAILS_PROVIDED = "DETAILS_PROVIDED"
}

export enum  MatchStatus {
  PENDING = 'PENDING',
  UNLIKED = 'UNLIKED',
  MATCHED = 'MATCHED', 
  DECLINED = 'DECLINED',
}