/** Every string the interface adds around your notice and purposes. */
export interface Messages {
  acceptAll: string;
  rejectAll: string;
  choose: string;
  save: string;
  close: string;
  launcher: string;
  preferencesTitle: string;
  dataItems: string;
  alwaysOn: string;
  rights: string;
  complaint: string;
  policy: string;
  contact: string;
  language: string;
  withdrawInfo: string;
  saving: string;
  saveFailed: string;
}

export const defaultMessages: Messages = {
  acceptAll: "Accept all",
  rejectAll: "Reject all",
  choose: "Choose",
  save: "Save choices",
  close: "Close",
  launcher: "Privacy choices",
  preferencesTitle: "Privacy choices",
  dataItems: "Personal data",
  alwaysOn: "Does not rely on consent",
  rights: "Use your privacy rights",
  complaint: "Complain to the Data Protection Board",
  policy: "Privacy policy",
  contact: "Questions",
  language: "Language",
  withdrawInfo: "You can change or withdraw your choices here at any time.",
  saving: "Saving your choices",
  saveFailed: "Your choices were not saved. Please try again.",
};
