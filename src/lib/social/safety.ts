export const REPORT_REASONS = [
  { id: "abuse", label: "Insults or threats" },
  { id: "hate", label: "Hate or racism" },
  { id: "spam", label: "Spam or scam" },
  { id: "underage", label: "Seems to be under 18" },
  { id: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
