/** Reasons people can give for reporting a public player card. */
export const CARD_REPORT_REASONS = {
  "not-them": "It isn’t them",
  offensive: "Offensive or unkind",
  spam: "Spam or fake",
  other: "Something else",
} as const;

export type CardReportReason = keyof typeof CARD_REPORT_REASONS;

export function isCardReportReason(value: string): value is CardReportReason {
  return Object.prototype.hasOwnProperty.call(CARD_REPORT_REASONS, value);
}
