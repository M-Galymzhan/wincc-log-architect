import { NetworkMetrics, UnifiedTag, ComfortTag, ProfessionalTag, TagDataType } from '../types';
import {
  comfortLoggingRate,
  isProFastTag,
  proLoggingRate,
  tagCount,
  unifiedBaseRate,
} from './loggingRates';

const ITEMS_PER_PDU = 8;

function getPayloadBytes(dataType?: TagDataType): number {
  switch (dataType) {
    case 'Bool':
      return 1;
    case 'Int':
      return 2;
    case 'Real':
    case 'DInt':
      return 4;
    case 'LReal':
      return 8;
    case 'String':
      return 32;
    default:
      return 4;
  }
}

interface NetworkRow {
  /** Values per second for all instances of the row. */
  rate: number;
  wireBytesPerSample: number;
}

function sumNetwork(rows: NetworkRow[]): NetworkMetrics {
  let entries = 0;
  let bytes = 0;
  rows.forEach((row) => {
    entries += row.rate;
    bytes += row.rate * row.wireBytesPerSample;
  });
  return formatNetworkMetrics(entries, bytes);
}

/** The panel polls the PLC before smoothing, so the base rate is used here on purpose. */
export function calculateUnifiedNetwork(tags: UnifiedTag[]): NetworkMetrics {
  return sumNetwork(
    tags.map((tag) => ({
      rate: unifiedBaseRate(tag) * tagCount(tag),
      // S7comm-plus / OPC UA overhead per item at about 8 items per PDU
      wireBytesPerSample: getPayloadBytes(tag.dataType) + 24,
    }))
  );
}

export function calculateComfortNetwork(tags: ComfortTag[]): NetworkMetrics {
  return sumNetwork(
    tags.map((tag) => ({
      rate: comfortLoggingRate(tag) * tagCount(tag),
      // S7comm polling overhead (240-byte PDU, about 8 items)
      wireBytesPerSample: getPayloadBytes(tag.dataType) + 28,
    }))
  );
}

export function calculateProfessionalNetwork(tags: ProfessionalTag[]): NetworkMetrics {
  return sumNetwork(
    tags.map((tag) => ({
      rate: proLoggingRate(tag) * tagCount(tag),
      wireBytesPerSample: getPayloadBytes(tag.dataType) + (isProFastTag(tag) ? 24 : 30),
    }))
  );
}

function formatNetworkMetrics(totalEntriesPerSec: number, totalWireBytesPerSec: number): NetworkMetrics {
  if (totalEntriesPerSec <= 0 || totalWireBytesPerSec <= 0 || !Number.isFinite(totalWireBytesPerSec)) {
    return {
      bandwidthKbps: 0,
      bandwidthMbps: 0,
      fastEthernetSaturationPct: 0,
      dailyTrafficMb: 0,
      monthlyTrafficGb: 0,
      telegramsPerSec: 0,
      networkStatus: 'safe',
      recommendationRu: 'Теги не заданы. Сетевой трафик архивации отсутствует.',
      recommendationEn: 'No tags configured. Network archiving traffic is zero.',
    };
  }

  const rawBandwidthKbps = (totalWireBytesPerSec * 8) / 1000;
  const rawBandwidthMbps = rawBandwidthKbps / 1000;
  const bandwidthKbps = Number(rawBandwidthKbps.toFixed(2));
  const bandwidthMbps = Number(rawBandwidthMbps.toFixed(4));
  // 100BASE-TX Fast Ethernet (100 Mbps) saturation % computed before rounding
  const fastEthernetSaturationPct = Number(((rawBandwidthMbps / 100) * 100).toFixed(3));
  const dailyTrafficMb = Number(((totalWireBytesPerSec * 86400) / (1024 * 1024)).toFixed(2));
  const monthlyTrafficGb = Number(((dailyTrafficMb * 30) / 1024).toFixed(2));
  const telegramsPerSec = Math.max(1, Math.round(totalEntriesPerSec / ITEMS_PER_PDU));

  let networkStatus: NetworkMetrics['networkStatus'] = 'safe';
  let recommendationRu = 'Нагрузка на Industrial Ethernet ниже 2%. Трафик архивации не влияет на обмен PROFINET RT.';
  let recommendationEn = 'Industrial Ethernet load is under 2%. Archiving traffic does not affect PROFINET RT polling.';

  if (rawBandwidthMbps >= 10) {
    networkStatus = 'critical';
    recommendationRu = 'Сетевая нагрузка превышает 10% Fast Ethernet. Выделите Gigabit Ethernet (1000BASE-T) и изолируйте трафик архивов в отдельный VLAN.';
    recommendationEn = 'Network load exceeds 10% of Fast Ethernet. Use Gigabit Ethernet (1000BASE-T) and isolate archive traffic in a dedicated VLAN.';
  } else if (rawBandwidthMbps >= 2) {
    networkStatus = 'warning';
    recommendationRu = 'Сетевая нагрузка 2-10% Fast Ethernet. Рекомендуется вынести SCADA на второй порт ПЛК (X2) или отдельный VLAN.';
    recommendationEn = 'Network load is 2-10% of Fast Ethernet. Move SCADA traffic to the secondary PLC port (X2) or a dedicated VLAN.';
  }

  return {
    bandwidthKbps,
    bandwidthMbps,
    fastEthernetSaturationPct,
    dailyTrafficMb,
    monthlyTrafficGb,
    telegramsPerSec,
    networkStatus,
    recommendationRu,
    recommendationEn,
  };
}
