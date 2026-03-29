// Points calculation for different materials
// 3 points for plastic, 5 points for metal
export const POINTS_CONFIG = {
  plastic: 3,
  metal: 5,
} as const;

export function calculatePoints(material: 'plastic' | 'metal'): number {
  return POINTS_CONFIG[material];
}

export function getTotalSessionPoints(deposits: Array<{ material: 'plastic' | 'metal' }>): number {
  return deposits.reduce((total, deposit) => {
    return total + calculatePoints(deposit.material);
  }, 0);
}

export function formatPoints(points: number): string {
  if (points >= 1000000) {
    return `${(points / 1000000).toFixed(1)}M`;
  }
  if (points >= 1000) {
    return `${(points / 1000).toFixed(1)}K`;
  }
  return points.toString();
}

export function getPointsColor(points: number): string {
  if (points >= 1000) return 'text-success';
  if (points >= 500) return 'text-secondary';
  if (points >= 100) return 'text-primary';
  return 'text-foreground';
}

// Rank calculations
export function getRankSuffix(rank: number): string {
  if (rank % 100 >= 11 && rank % 100 <= 13) {
    return 'th';
  }
  switch (rank % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

export function formatRank(rank: number): string {
  return `${rank}${getRankSuffix(rank)}`;
}
