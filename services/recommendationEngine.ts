export type RecommendationCandidate = {
  id: string; name: string; distanceFromRouteMiles?: number; distanceFromChargerMiles?: number;
  chargingSpeed?: string; rating?: number; reviewCount?: number; categories?: string[];
  blackOwned?: boolean; communityVerified?: boolean; touristRelevance?: number;
};
export type RecommendationPreferences = { categories?: string[]; prioritizeBlackOwned?: boolean; preferFastCharging?: boolean; preferVerified?: boolean };
export type RankedRecommendation = RecommendationCandidate & { score: number; confidence: number; reasons: string[] };

const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));
export function rankRecommendations(candidates: RecommendationCandidate[], preferences: RecommendationPreferences = {}): RankedRecommendation[] {
  const wanted = new Set((preferences.categories ?? []).map(x => x.toLowerCase()));
  return candidates.map(candidate => {
    let score = 0, evidence = 0; const reasons: string[] = [];
    if (candidate.distanceFromRouteMiles != null) { const points = 22 * clamp(1 - candidate.distanceFromRouteMiles / 10); score += points; evidence++; if (candidate.distanceFromRouteMiles <= 2) reasons.push("close to your route"); }
    if (candidate.distanceFromChargerMiles != null) { const points = 22 * clamp(1 - candidate.distanceFromChargerMiles / 5); score += points; evidence++; if (candidate.distanceFromChargerMiles <= 1) reasons.push("walkable from charging"); }
    if (candidate.rating != null) { score += 14 * clamp((candidate.rating - 2.5) / 2.5); evidence++; if (candidate.rating >= 4.5) reasons.push("highly rated"); }
    if (candidate.reviewCount != null) { score += 6 * clamp(Math.log10(candidate.reviewCount + 1) / 3); evidence++; }
    const categories = (candidate.categories ?? []).map(x => x.toLowerCase());
    const matches = categories.filter(x => wanted.has(x)).length; if (matches) { score += Math.min(14, matches * 7); reasons.push("matches your interests"); evidence++; }
    if (categories.some(x => /park|museum|recreation|landmark|tour|attraction|hiking/.test(x))) { score += 8 * (candidate.touristRelevance ?? 0.75); reasons.push("recreation or cultural stop"); evidence++; }
    if (candidate.blackOwned) { score += preferences.prioritizeBlackOwned === false ? 7 : 14; reasons.push("Black-owned attribution"); evidence++; }
    if (candidate.communityVerified) { score += preferences.preferVerified === false ? 4 : 9; reasons.push("community verified"); evidence++; }
    if (candidate.chargingSpeed?.includes("DC Fast")) { score += preferences.preferFastCharging === false ? 3 : 8; reasons.push("fast charging nearby"); evidence++; }
    return { ...candidate, score: Math.round(clamp(score / 100) * 100), confidence: Math.round(clamp(evidence / 7) * 100), reasons: reasons.slice(0, 3) };
  }).sort((a, b) => b.score - a.score || b.confidence - a.confidence);
}
