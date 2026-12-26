/** Why the courier could not hand the order over. The keys are the server's (FailedDelivery::REASONS). */
export const DELIVERY_FAILURES = [
  { key: 'no_answer', ar: 'الزبون ما عم يرد', en: 'The customer is not answering' },
  { key: 'not_home', ar: 'ما في حدا بالعنوان', en: 'Nobody is at the address' },
  { key: 'wrong_address', ar: 'ما لقيت العنوان', en: 'I could not find the address' },
  { key: 'later', ar: 'الزبون بدو ياه بوقت تاني', en: 'The customer wants it another time' },
  { key: 'refused', ar: 'الزبون ما بدو يستلمه', en: 'The customer does not want it' },
] as const;

export type DeliveryFailureKey = (typeof DELIVERY_FAILURES)[number]['key'];
