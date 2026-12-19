/** Contact form rules, shared by the form and the server (client-safe). */

export const CONTACT_TOPICS = [
  { value: "question", label: "A question" },
  { value: "problem", label: "Something isn't working" },
  { value: "account", label: "Help with my account" },
  { value: "report", label: "Report a person or content" },
  { value: "idea", label: "An idea" },
  { value: "other", label: "Something else" },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"];

export function topicLabel(value: string) {
  return CONTACT_TOPICS.find((t) => t.value === value)?.label ?? value;
}

export const CONTACT_BODY_MIN = 10;
export const CONTACT_BODY_MAX = 3000;
