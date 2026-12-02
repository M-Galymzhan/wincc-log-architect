import { Language, StorageMediumKey } from '../types';

export interface SiemensHardwareItem {
  name: string;
  mlfb: string;
  verifiedSiemensMlfb: boolean;
  capacityGb: number;
  type: 'sd' | 'usb' | 'ssd';
  descriptionRu: string;
  descriptionEn: string;
  recommendedFor: string;
  recommendedForRu: string;
  recommendedForEn: string;
}

/**
 * Verified Siemens SIMATIC storage order numbers (MLFB) and standard third-party media profiles.
 * Verified MLFBs:
 * - 6AV2181-8XP00-0AX0: SIMATIC SD Card 2 GB (Comfort Panels)
 * - 6AV6881-0AP40-0AA0: SIMATIC SD Card 32 GB Indoor (Unified Comfort Panels, TIA V16+)
 * - 6AV6881-0AQ40-0AA0: SIMATIC SD Card 32 GB Outdoor (Unified Comfort / Comfort Outdoor, TIA V16+)
 * - 6ES7648-0DC60-0AA0: SIMATIC IPC USB FlashDrive 16 GB
 */
export const SIEMENS_STORAGE_CATALOG: Record<string, SiemensHardwareItem> = {
  sd_2g: {
    name: 'SIMATIC SD Card 2 GB',
    mlfb: '6AV2181-8XP00-0AX0',
    verifiedSiemensMlfb: true,
    capacityGb: 2,
    type: 'sd',
    descriptionRu: 'Промышленная SD-карта Siemens с SLC NAND для панелей SIMATIC HMI Comfort.',
    descriptionEn: 'Industrial Siemens SLC NAND SD card for SIMATIC HMI Comfort panels.',
    recommendedFor: 'SIMATIC Comfort Panels (TP/KP)',
    recommendedForRu: 'SIMATIC Comfort Panels (TP/KP)',
    recommendedForEn: 'SIMATIC Comfort Panels (TP/KP)',
  },
  sd_32g_indoor: {
    name: 'SIMATIC SD Card 32 GB (Indoor)',
    mlfb: '6AV6881-0AP40-0AA0',
    verifiedSiemensMlfb: true,
    capacityGb: 32,
    type: 'sd',
    descriptionRu: 'Промышленная SD-карта Siemens 32 ГБ (Indoor) для слота данных X51 панелей Unified Comfort (TIA Portal V16+).',
    descriptionEn: 'Industrial Siemens 32 GB SD card (Indoor) for Data Slot X51 on Unified Comfort Panels (TIA Portal V16+).',
    recommendedFor: 'SIMATIC Unified Comfort Panels (Slot X51)',
    recommendedForRu: 'SIMATIC Unified Comfort (слот X51, в помещении)',
    recommendedForEn: 'SIMATIC Unified Comfort (Slot X51, indoor)',
  },
  sd_32g_outdoor: {
    name: 'SIMATIC SD Card 32 GB (Outdoor)',
    mlfb: '6AV6881-0AQ40-0AA0',
    verifiedSiemensMlfb: true,
    capacityGb: 32,
    type: 'sd',
    descriptionRu: 'Промышленная SD-карта Siemens 32 ГБ расширенного температурного диапазона для Unified Comfort и Outdoor-панелей.',
    descriptionEn: 'Extended-temperature industrial Siemens 32 GB SD card for Unified Comfort and Outdoor panels.',
    recommendedFor: 'SIMATIC Unified Comfort / Outdoor (Slot X51)',
    recommendedForRu: 'SIMATIC Unified Comfort / Outdoor (слот X51)',
    recommendedForEn: 'SIMATIC Unified Comfort / Outdoor (Slot X51)',
  },
  usb_16g: {
    name: 'SIMATIC IPC USB FlashDrive 16 GB',
    mlfb: '6ES7648-0DC60-0AA0',
    verifiedSiemensMlfb: true,
    capacityGb: 16,
    type: 'usb',
    descriptionRu: 'Промышленный USB-накопитель Siemens 16 ГБ в металлическом корпусе для портов X61–X64 и SIMATIC IPC.',
    descriptionEn: 'Industrial Siemens 16 GB USB flash drive in rugged housing for ports X61-X64 and SIMATIC IPC.',
    recommendedFor: 'Unified Basic / Unified Comfort (USB X61) / SIMATIC IPC',
    recommendedForRu: 'Unified Basic / Unified Comfort (USB X61) / SIMATIC IPC',
    recommendedForEn: 'Unified Basic / Unified Comfort (USB X61) / SIMATIC IPC',
  },
  sd_custom_x51: {
    name: 'Industrial SDHC/SDXC (Slot X51 Data)',
    mlfb: 'Third-party High Endurance / Industrial',
    verifiedSiemensMlfb: false,
    capacityGb: 32,
    type: 'sd',
    descriptionRu: 'Сторонняя SDHC/SDXC карта для слота X51 (Data). Для круглосуточной записи SQLite выбирайте Industrial pSLC/MLC с защитой от пропадания питания (PLP).',
    descriptionEn: 'Third-party SDHC/SDXC card for Data Slot X51. Choose Industrial pSLC/MLC with Power-Loss Protection (PLP) for 24/7 SQLite logging.',
    recommendedFor: 'Unified Comfort Slot X51 (High Endurance / pSLC)',
    recommendedForRu: 'Unified Comfort, слот X51 (High Endurance / pSLC)',
    recommendedForEn: 'Unified Comfort Slot X51 (High Endurance / pSLC)',
  },
  sd_custom: {
    name: 'Industrial SDHC Card (Comfort SD Slot)',
    mlfb: 'Third-party Industrial SDHC (<= 32 GB FAT32)',
    verifiedSiemensMlfb: false,
    capacityGb: 8,
    type: 'sd',
    descriptionRu: 'Сторонняя SDHC карта (до 32 ГБ, FAT32) для панелей SIMATIC Comfort. Карты SDXC > 32 ГБ не поддерживаются Windows CE 6.0.',
    descriptionEn: 'Third-party SDHC card (up to 32 GB, FAT32) for SIMATIC Comfort panels. SDXC > 32 GB is unsupported on Windows CE 6.0.',
    recommendedFor: 'SIMATIC Comfort Panels (FAT32 <= 32 GB)',
    recommendedForRu: 'SIMATIC Comfort Panels (FAT32 <= 32 ГБ)',
    recommendedForEn: 'SIMATIC Comfort Panels (FAT32 <= 32 GB)',
  },
  usb_custom: {
    name: 'User USB Flash Drive (Port X61-X64)',
    mlfb: 'Third-party USB Flash (Industrial PLP recommended)',
    verifiedSiemensMlfb: false,
    capacityGb: 64,
    type: 'usb',
    descriptionRu: 'Сторонний USB-накопитель для портов X61–X64 (поддерживаются FAT32, NTFS и exFAT). Для 24/7 записи выбирайте промышленный класс с PLP.',
    descriptionEn: 'Third-party USB drive for ports X61-X64 (FAT32, NTFS, and exFAT supported). Choose industrial grade with PLP for 24/7 logging.',
    recommendedFor: 'Unified Basic / Unified Comfort (USB X61-X64)',
    recommendedForRu: 'Unified Basic / Unified Comfort (USB X61-X64)',
    recommendedForEn: 'Unified Basic / Unified Comfort (USB X61-X64)',
  },
  ssd_custom: {
    name: 'Industrial / Enterprise SSD (IPC / Server)',
    mlfb: 'Enterprise SATA / NVMe SSD (RAID 1 / 10)',
    verifiedSiemensMlfb: false,
    capacityGb: 256,
    type: 'ssd',
    descriptionRu: 'Промышленный NVMe или SATA SSD с защитой от потери питания для SIMATIC IPC и серверов SCADA.',
    descriptionEn: 'Industrial NVMe or SATA SSD with power-loss protection for SIMATIC IPC and SCADA servers.',
    recommendedFor: 'WinCC Unified PC RT / WinCC Professional / WinCC V7-V8',
    recommendedForRu: 'WinCC Unified PC RT / WinCC Professional / WinCC V7-V8',
    recommendedForEn: 'WinCC Unified PC RT / WinCC Professional / WinCC V7-V8',
  },
};

export function normalizeStorageMedium(mediumKey?: string): StorageMediumKey {
  switch (mediumKey) {
    case 'sd_512m':
    case 'sd_2g':
      return 'sd_2g';
    case 'sd_4g':
    case 'sd_custom':
      return 'sd_custom';
    case 'sd_12g':
    case 'sd_32g':
    case 'sd_32g_indoor':
      return 'sd_32g_indoor';
    case 'sd_32g_outdoor':
      return 'sd_32g_outdoor';
    case 'sd_custom_x52':
    case 'sd_custom_x51':
      return 'sd_custom_x51';
    case 'usb_128g':
    case 'usb_custom':
      return 'usb_custom';
    case 'usb_16g':
      return 'usb_16g';
    case 'ssd_custom':
      return 'ssd_custom';
    default:
      return 'sd_32g_indoor';
  }
}

export function getSiemensArticle(mediumKey: string): SiemensHardwareItem {
  const normalized = normalizeStorageMedium(mediumKey);
  return SIEMENS_STORAGE_CATALOG[normalized] || SIEMENS_STORAGE_CATALOG.sd_32g_indoor;
}

export function getArticleRecommendation(item: SiemensHardwareItem, lang: Language): string {
  return lang === 'ru' ? item.recommendedForRu : item.recommendedForEn;
}
