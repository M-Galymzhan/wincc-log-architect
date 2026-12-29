import { describe, it, expect } from 'vitest';
import {
  calculateDataReductionFactor,
  calculateSmoothingAndLimitsFactor,
  checkTagCompatibility,
  adaptMasterTagToUnified,
  adaptMasterTagToComfort,
  adaptMasterTagToProfessional,
  adaptUnifiedToMasterTag,
  adaptComfortToMasterTag,
  adaptProfessionalToMasterTag,
} from '../../src/lib/calculator/smoothingEngine';
import {
  calculateUnifiedNetwork,
  calculateComfortNetwork,
  calculateProfessionalNetwork,
} from '../../src/lib/calculator/networkEngine';
import { masterLoggingRate, unifiedLoggingRate } from '../../src/lib/calculator/loggingRates';
import { MasterLoggingTag } from '../../src/lib/types';

const sampleMasterTag: MasterLoggingTag = {
  id: 'mt_1',
  name: 'MainBearing1',
  processTag: 'PLC1_MainBearing1.val',
  description: 'Primary Thrust Bearing Temp',
  dataType: 'Real',
  loggingMode: 'cyclic',
  cycleSec: 1,
  cycleFactor: 1,
  smoothingMode: 'swinging_door',
  smoothingDelta: 2.0,
  limitScope: 'no_limits',
  compressionMode: 'no_compression',
  count: 2,
  targetLogName: 'Trend_Logs',
};

describe('Smoothing, Cross-Platform Adapters & Network Engine', () => {
  it('computes Swinging Door factor responding to smoothingDelta (0.12 at delta=2.0)', () => {
    expect(calculateDataReductionFactor(sampleMasterTag)).toBeCloseTo(0.12, 3);
    const wider = calculateDataReductionFactor({ ...sampleMasterTag, smoothingDelta: 8.0 });
    const tighter = calculateDataReductionFactor({ ...sampleMasterTag, smoothingDelta: 0.5 });
    expect(wider).toBeLessThan(0.12);
    expect(tighter).toBeGreaterThan(0.12);
  });

  it('guards minTimeSec > maxTimeSec and separates secondary factor from loggingMode baseline', () => {
    const f = calculateSmoothingAndLimitsFactor({
      loggingMode: 'onchange',
      cycleSec: 10,
      smoothingMode: 'no_smoothing',
      limitScope: 'no_limits',
      maxTimeSec: 60,
      minTimeSec: 120, // invalid > maxTimeSec -> clamped
    });
    expect(f).toBeGreaterThan(0);
    expect(f).toBeLessThanOrEqual(1);
  });

  it('preserves descriptions separately from names across Push/Pull round-trips and localizes warnings', () => {
    const ut = adaptMasterTagToUnified(sampleMasterTag);
    expect(ut.name).toBe('MainBearing1');
    expect(ut.description).toBe('Primary Thrust Bearing Temp');

    const back = adaptUnifiedToMasterTag(ut, 0, { dataLogs: [{ id: 'default_data_log', name: 'Trend_Logs' }] });
    expect(back.name).toBe('MainBearing1');
    expect(back.description).toBe('Primary Thrust Bearing Temp');

    const comfortEn = adaptMasterTagToComfort(sampleMasterTag, { lang: 'en' });
    expect(comfortEn.warnings.length).toBeGreaterThan(0);
    expect(comfortEn.warnings[0]).toMatch(/Swinging Door/);
    expect(comfortEn.tag.description).toBe('Primary Thrust Bearing Temp');

    const proEn = adaptMasterTagToProfessional(sampleMasterTag, { lang: 'en' });
    expect(proEn.archiveType).toBe('fast');
    expect(proEn.warnings.length).toBeGreaterThan(0);
    expect(proEn.tag.cycleSec).toBeGreaterThan(1); // reduction reflected

    const backComfort = adaptComfortToMasterTag(comfortEn.tag);
    expect(backComfort.name).toBe('MainBearing1');
    const backPro = adaptProfessionalToMasterTag(proEn.tag);
    expect(backPro.name).toBe('MainBearing1');
  });

  it('validates platform compatibility including sub-500ms Unified and <= 60s Professional Fast rule', () => {
    const fastSub = checkTagCompatibility({ ...sampleMasterTag, cycleSec: 0.2 }, 'unified');
    expect(fastSub.status).toBe('partial');

    const pro60 = checkTagCompatibility({ ...sampleMasterTag, cycleSec: 60 }, 'professional');
    expect(pro60.effectiveModeEn).toContain('TagLoggingFast');

    const pro61 = checkTagCompatibility({ ...sampleMasterTag, cycleSec: 61 }, 'professional');
    expect(pro61.effectiveModeEn).toContain('TagLoggingSlow');
  });

  it('computes accurate Industrial Ethernet metrics honoring cycleFactor, ondemand, and DataTypes', () => {
    const net1 = calculateUnifiedNetwork([
      { id: '1', description: 'T', mode: 'cyclic', cycleSec: 1, cycleFactor: 2, entriesPerSec: 0.5, count: 10, dataType: 'Real' },
    ]);
    const net2 = calculateUnifiedNetwork([
      { id: '1', description: 'T', mode: 'cyclic', cycleSec: 2, cycleFactor: 1, entriesPerSec: 0.5, count: 10, dataType: 'Real' },
    ]);
    expect(net1.bandwidthKbps).toBe(net2.bandwidthKbps);

    const strComfort = calculateComfortNetwork([
      { id: '1', description: 'S', mode: 'cyclic', cycleSec: 1, count: 10, dataType: 'String' },
    ]);
    const boolComfort = calculateComfortNetwork([
      { id: '1', description: 'B', mode: 'cyclic', cycleSec: 1, count: 10, dataType: 'Bool' },
    ]);
    expect(strComfort.bandwidthKbps).toBeGreaterThan(boolComfort.bandwidthKbps);

    const proNet = calculateProfessionalNetwork([
      { id: '1', description: 'P', cycleSec: 1, count: 50, archiveType: 'fast', dataType: 'Real' },
    ]);
    expect(proNet.fastEthernetSaturationPct).toBeGreaterThan(0);
  });

  it('applies maximum and minimum time to on-change tags as a floor and a ceiling of the rate', () => {
    const tag: MasterLoggingTag = {
      ...sampleMasterTag,
      loggingMode: 'onchange',
      smoothingMode: 'no_smoothing',
      changeRatePerSec: 0.01,
    };
    // Changes every 100 s, but a record is forced every 10 s
    expect(masterLoggingRate({ ...tag, maxTimeSec: 10 })).toBeCloseTo(0.1, 6);
    // Changes twice a second, but at most one record per 5 s is written
    expect(masterLoggingRate({ ...tag, changeRatePerSec: 2, minTimeSec: 5 })).toBeCloseTo(0.2, 6);
  });

  it('keeps change rates, engineering data and modes on the way to a runtime and back', () => {
    const tag: MasterLoggingTag = {
      ...sampleMasterTag,
      loggingMode: 'onchange',
      changeRatePerSec: 0.25,
      tia: { DataType: 'Word', Connection: 'PLC1' },
    };
    const back = adaptUnifiedToMasterTag(adaptMasterTagToUnified(tag));
    expect(back.changeRatePerSec).toBeCloseTo(0.25, 6);
    expect(back.tia).toEqual(tag.tia);
    expect(masterLoggingRate(back)).toBeCloseTo(masterLoggingRate(tag), 6);

    const comfort = adaptComfortToMasterTag(adaptMasterTagToComfort(tag).tag);
    expect(comfort.changeRatePerSec).toBeCloseTo(0.25, 6);

    const onDemand: MasterLoggingTag = { ...sampleMasterTag, loggingMode: 'ondemand', smoothingMode: 'no_smoothing' };
    expect(unifiedLoggingRate(adaptMasterTagToUnified(onDemand))).toBeCloseTo(masterLoggingRate(onDemand), 6);
  });
});
