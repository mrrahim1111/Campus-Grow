// Official CampusGrow branding & CG Points presentation helpers

export const BRAND_NAME = "CampusGrow";
export const BRAND_TAGLINE = "Grow Beyond the Campus.";

export const CG_UNIT_SINGULAR = "CG Point";
export const CG_UNIT_PLURAL = "CG Points";

export function formatCGPoints(amount: number): string {
  return `${amount} ${Math.abs(amount) === 1 ? CG_UNIT_SINGULAR : CG_UNIT_PLURAL}`;
}

export function formatCGPointsShort(amount: number): string {
  return `${amount} CG Pts`;
}
