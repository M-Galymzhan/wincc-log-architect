import type { StorageMediumKey } from '../types';
import { normalizeStorageMedium } from './mlfbCatalog';

export function getStorageMountPath(
  platform: 'unified' | 'comfort',
  medium: StorageMediumKey | undefined,
  isPcRt: boolean,
  isMssql: boolean = false
): string {
  const normalized = normalizeStorageMedium(medium);
  const isUsb = normalized === 'usb_16g' || normalized === 'usb_custom';

  if (platform === 'unified') {
    if (isPcRt) {
      return isMssql
        ? 'Microsoft SQL Server (WinCC Unified RT)'
        : 'C:\\ProgramData\\Siemens\\Automation\\LogData';
    }
    return isUsb ? '/media/simatic/X61' : '/media/simatic/X51';
  }

  if (isPcRt) return 'C:\\Logs';
  return isUsb ? '\\Storage Card USB\\Logs' : '\\Storage Card SD\\Logs';
}
