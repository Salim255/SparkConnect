/**
 * Lifecycle state of a user account. Only `active` accounts may sign in or
 * refresh sessions; the other states are reserved for moderation and
 * self-service deactivation features in later phases.
 */
export enum AccountStatus {
  Active = 'active',
  Suspended = 'suspended',
  Deactivated = 'deactivated',
}
