import type { NandClass, StorageMediumKey } from '../types';
import { normalizeStorageMedium } from './mlfbCatalog';
import { SIMATIC_SD_2G_CYCLES } from './siemensLimits';

export const NAND_CYCLES: Record<NandClass, number> = {
  slc: 60_000,
  pslc: 20_000,
  mlc: 3_000,
  tlc: 1_000,
  qlc: 300,
};

/** Class assumed when the user has not chosen one. Siemens publishes cycles only for the 2 GB card. */
const DEFAULT_NAND: Partial<Record<StorageMediumKey, NandClass>> = {
  sd_32g_indoor: 'pslc',
  sd_32g_outdoor: 'pslc',
  usb_16g: 'mlc',
  sd_custom_x51: 'tlc',
  sd_custom: 'tlc',
  usb_custom: 'tlc',
};

/** True when endurance comes from a data sheet and the NAND class selector does not apply. */
export function hasDatasheetEndurance(medium: string | undefined): boolean {
  return normalizeStorageMedium(medium) === 'sd_2g';
}

export function getEffectiveNandClass(medium: string | undefined, nandClass?: NandClass): NandClass {
  return nandClass ?? DEFAULT_NAND[normalizeStorageMedium(medium)] ?? 'tlc';
}

export function getMediumPeCycles(
  medium: string | undefined,
  nandClass?: NandClass
): { peCycles: number; maxYears: number } {
  const normalized = normalizeStorageMedium(medium);
  if (normalized === 'sd_2g') return { peCycles: SIMATIC_SD_2G_CYCLES, maxYears: 30 };
  if (normalized === 'ssd_custom') return { peCycles: 1500, maxYears: 50 };
  return { peCycles: NAND_CYCLES[getEffectiveNandClass(normalized, nandClass)], maxYears: 30 };
}

export interface FlashLifeResult {
  dailyWrittenGb: number;
  totalCardTbwTb: number;
  peCycles: number;
  estimatedWearPct10Y: number;
  estimatedFlashLifeYears: number;
  flashLifeApplicable: boolean;
  flashLifeReason: 'overflow' | 'pc_rt' | 'zero_writes' | 'ok';
}

export function estimateFlashLife(params: {
  medium: string | undefined;
  nandClass?: NandClass;
  capacityGb: number;
  dailyWrittenGb: number;
  isPcRt: boolean;
  isOverflow: boolean;
}): FlashLifeResult {
  const { peCycles, maxYears } = getMediumPeCycles(params.medium, params.nandClass);
  const totalGb = params.capacityGb * peCycles;
  const flashLifeReason: FlashLifeResult['flashLifeReason'] = params.isPcRt
    ? 'pc_rt'
    : params.isOverflow
      ? 'overflow'
      : params.dailyWrittenGb <= 0
        ? 'zero_writes'
        : 'ok';
  const flashLifeApplicable = flashLifeReason === 'ok';
  return {
    dailyWrittenGb: params.dailyWrittenGb,
    totalCardTbwTb: totalGb / 1024,
    peCycles,
    estimatedWearPct10Y:
      totalGb > 0 ? Number((((params.dailyWrittenGb * 3650) / totalGb) * 100).toFixed(2)) : 0,
    estimatedFlashLifeYears: flashLifeApplicable
      ? Math.min(maxYears, totalGb / (params.dailyWrittenGb * 365))
      : maxYears,
    flashLifeApplicable,
    flashLifeReason,
  };
}
