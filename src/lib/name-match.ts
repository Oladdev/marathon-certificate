export function normalizeMatricNumber(value: string): string {
  return value.replace(/\s+/g, "").trim().toUpperCase();
}

function formatNameWord(word: string): string {
  return word
    .split("-")
    .map((segment) => {
      if (!segment) return segment;
      const isAllUpper =
        segment === segment.toUpperCase() && segment !== segment.toLowerCase();
      const isAllLower =
        segment === segment.toLowerCase() && segment !== segment.toUpperCase();
      if (isAllUpper || isAllLower) {
        return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase();
      }
      return segment.charAt(0).toUpperCase() + segment.slice(1);
    })
    .join("-");
}

export function cleanFullName(value: string): string {
  return value
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map(formatNameWord)
    .join(" ");
}

function tokenizeName(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[.,']/g, " ")
    .split(/[\s-]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

/**
 * Verifies a runner's typed name against their registered full name.
 * Accepts any name order (Surname First or First Name First), partial names
 * (e.g., Surname + First Name without Middle Name), and surname-only entries.
 */
export function doesNameMatch(
  typedName: string,
  registeredName: string
): boolean {
  const inputTokens = Array.from(new Set(tokenizeName(typedName)));
  const registeredTokens = Array.from(new Set(tokenizeName(registeredName)));

  if (inputTokens.length === 0 || registeredTokens.length === 0) {
    return false;
  }

  const registeredSet = new Set(registeredTokens);
  const matchingTokens = inputTokens.filter((token) =>
    registeredSet.has(token)
  );

  // If only a single name (surname) was registered, accept when that surname is typed
  if (registeredTokens.length === 1) {
    return matchingTokens.length === 1;
  }

  // If the runner typed a single name token, require >= 3 chars and exact token match
  if (inputTokens.length === 1) {
    return inputTokens[0].length >= 3 && matchingTokens.length === 1;
  }

  // When typing 2+ words: match if every meaningful word typed is in the registered name,
  // OR if at least 2 distinct words match (handles extra/omitted middle names).
  const meaningfulInput = inputTokens.filter((t) => t.length >= 2);
  const allMeaningfulMatch =
    meaningfulInput.length > 0 &&
    meaningfulInput.every((token) => registeredSet.has(token));

  return allMeaningfulMatch || matchingTokens.length >= 2;
}

const STANDARD_MATRIC_REGEX = /^(?:[A-Z]{2,3}\/)?\d{2}\/\d{3,5}$/;

export function getParticipantReviewFlags(participant: {
  full_name: string;
  matric_number: string;
}): string[] {
  const flags: string[] = [];
  const words = participant.full_name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    flags.push("Single name only");
  }
  const normalizedMatric = normalizeMatricNumber(participant.matric_number);
  if (!STANDARD_MATRIC_REGEX.test(normalizedMatric)) {
    flags.push("Check matric number");
  }
  return flags;
}
