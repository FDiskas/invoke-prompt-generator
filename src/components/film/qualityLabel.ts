import type { QualityLevel } from "@/domain/schema";
import { translate as t } from "@/i18n/translate";

export function qualityLabel(quality: QualityLevel): string {
  const labels: Record<QualityLevel, string> = {
    low: t.qualityLow,
    medium: t.qualityMedium,
    high: t.qualityHigh,
    ultra: t.qualityUltra,
  };
  return labels[quality];
}
