import { NetworkMetrics, UnifiedTag, ComfortTag, ProfessionalTag, TagDataType } from '../types';

const ITEMS_PER_PDU = 8;

function safeFinite(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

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

export function calculateUnifiedNetwork(tags: UnifiedTag[]): NetworkMetrics {
  let totalEntriesPerSec = 0;
  let totalWireBytesPerSec = 0;

  tags.forEach((tag) => {
    const count = Math.max(0, Math.floor(safeFinite(tag.count, 0)));
    if (count === 0) return;

    let rate = 0;
    if (tag.mode === 'cyclic') {
      const effectiveCycle = Math.max(
        0.01,
        safeFinite(tag.cycleSec, 1) * Math.max(1, safeFinite(tag.cycleFactor, 1))
      );
      rate = 1 / effectiveCycle;
    } else if (tag.mode === 'ondemand') {
      rate = Math.max(0, safeFinite(tag.entriesPerSec, 0.02));
    } else {
      rate = Math.max(0, safeFinite(tag.entriesPerSec, 0.0167));
    }

    // Industrial Ethernet + S7comm-plus / OPC UA Binary overhead per item (~8 items/PDU)
    const wireBytesPerSample = getPayloadBytes(tag.dataType) + 24;

    totalEntriesPerSec += rate * count;
    totalWireBytesPerSec += rate * count * wireBytesPerSample;
  });

  return formatNetworkMetrics(totalEntriesPerSec, totalWireBytesPerSec);
}

export function calculateComfortNetwork(tags: ComfortTag[]): NetworkMetrics {
  let totalEntriesPerSec = 0;
  let totalWireBytesPerSec = 0;

  tags.forEach((tag) => {
    const count = Math.max(0, Math.floor(safeFinite(tag.count, 0)));
    if (count === 0) return;

    let rate = 0;
    if (tag.mode === 'cyclic') {
      const cycle = Math.max(0.01, safeFinite(tag.cycleSec, 1));
      rate = 1 / cycle;
    } else {
      rate = 0.0167;
    }

    // Standard S7comm polling overhead (Comfort Panel PDU 240B, ~8 items/PDU -> payload + 28B overhead)
    const wireBytesPerSample = getPayloadBytes(tag.dataType) + 28;

    totalEntriesPerSec += rate * count;
    totalWireBytesPerSec += rate * count * wireBytesPerSample;
  });

  return formatNetworkMetrics(totalEntriesPerSec, totalWireBytesPerSec);
}

export function calculateProfessionalNetwork(tags: ProfessionalTag[]): NetworkMetrics {
  let totalEntriesPerSec = 0;
  let totalWireBytesPerSec = 0;

  tags.forEach((tag) => {
    const count = Math.max(0, Math.floor(safeFinite(tag.count, 0)));
    if (count === 0) return;

    const cycle = Math.max(0.01, safeFinite(tag.cycleSec, 1));
    const rate = 1 / cycle;

    const isFast = tag.archiveType ? tag.archiveType === 'fast' : cycle <= 60;
    const overhead = isFast ? 24 : 30;
    const wireBytesPerSample = getPayloadBytes(tag.dataType) + overhead;

    totalEntriesPerSec += rate * count;
    totalWireBytesPerSec += rate * count * wireBytesPerSample;
  });

  return formatNetworkMetrics(totalEntriesPerSec, totalWireBytesPerSec);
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
