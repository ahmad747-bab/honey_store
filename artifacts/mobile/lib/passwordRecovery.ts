export type RecoveryContact = {
  value: string;
  type: 'email' | 'phone';
};

let pendingRecoveryContact: RecoveryContact | null = null;

export function setPendingRecoveryContact(contact: RecoveryContact) {
  pendingRecoveryContact = contact;
}

export function getPendingRecoveryContact() {
  return pendingRecoveryContact;
}

export function clearPendingRecoveryContact() {
  pendingRecoveryContact = null;
}
