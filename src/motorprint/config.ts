/**
 * Configuration for motorprint UI features (toast and puzzle).
 * Set NEXT_PUBLIC_MOTORPRINT_UI_ENABLED=false to disable.
 */
export const MOTORPRINT_UI_ENABLED =
  process.env.NEXT_PUBLIC_MOTORPRINT_UI_ENABLED !== "false";

interface SignalsLike {
  teleportClick?: number;
  pressure0?: number;
  keylessInsert?: number;
}

/**
 * High confidence bot detection: either automation signals fired,
 * or score is well above threshold with enough windows.
 */
export function isHighConfidenceBot(
  isBot: boolean,
  score: number,
  threshold: number,
  windows: number,
  signals?: SignalsLike
): boolean {
  if (!isBot) return false;
  
  // Automation provenance signals fired
  if (signals) {
    const hasSignals = 
      (signals.teleportClick || 0) > 0 ||
      (signals.pressure0 || 0) > 0 ||
      (signals.keylessInsert || 0) > 0;
    if (hasSignals) return true;
  }
  
  // Score clearly above threshold with enough observation
  return windows >= 4 && score > threshold + 0.1;
}
