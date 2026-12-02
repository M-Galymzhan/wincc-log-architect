import { UnifiedTag, ComfortTag, ProfessionalTag, MasterLoggingTag, Language, createId } from './types';

export interface BilingualPresetTag<T> {
  tag: Omit<T, 'id' | 'description'>;
  descRu: string;
  descEn: string;
}

export interface IndustryPreset {
  id: string;
  nameRu: string;
  nameEn: string;
  descRu: string;
  descEn: string;
  icon: string;
  enableAudit?: boolean;
  unifiedTags: Omit<UnifiedTag, 'id'>[];
  unifiedTagsEn: Omit<UnifiedTag, 'id'>[];
  comfortTags: Omit<ComfortTag, 'id'>[];
  comfortTagsEn: Omit<ComfortTag, 'id'>[];
  proTags: Omit<ProfessionalTag, 'id'>[];
  proTagsEn: Omit<ProfessionalTag, 'id'>[];
}

export const INDUSTRY_PRESETS: IndustryPreset[] = [
  {
    id: 'pump_station',
    nameRu: 'КНС / Насосная станция',
    nameEn: 'Pumping Station / Water',
    descRu: 'Давления нагнетания, уровни в резервуарах, токи двигателей, моточасы и суточные расходы',
    descEn: 'Discharge pressures, sump levels, motor currents, runtimes, and daily totalizers',
    icon: 'Droplets',
    unifiedTags: [
      { name: 'Header_Pressure', description: 'Давление в напорном коллекторе (0.5 с)', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 6, dataType: 'Real' },
      { name: 'Sump_Level', description: 'Уровни в приемном резервуаре (1 с)', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 4, dataType: 'Real' },
      { name: 'Pump_Current_Temp', description: 'Токи и температуры обмоток насосов (2 с)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 18, dataType: 'Real' },
      { name: 'Flow_Totalizer', description: 'Суточные счетчики расходомеров (10 с)', mode: 'cyclic', cycleSec: 10, entriesPerSec: 0.1, count: 8, dataType: 'DInt' },
      { name: 'Valve_Status', description: 'Концевики и аварии задвижек (по изм.)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 24, dataType: 'Bool' },
    ],
    unifiedTagsEn: [
      { name: 'Header_Pressure', description: 'Discharge Header Pressure (0.5s)', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 6, dataType: 'Real' },
      { name: 'Sump_Level', description: 'Wet Well Sump Levels (1s)', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 4, dataType: 'Real' },
      { name: 'Pump_Current_Temp', description: 'Pump Currents & Winding Temps (2s)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 18, dataType: 'Real' },
      { name: 'Flow_Totalizer', description: 'Daily Flow Totalizers (10s)', mode: 'cyclic', cycleSec: 10, entriesPerSec: 0.1, count: 8, dataType: 'DInt' },
      { name: 'Valve_Status', description: 'Actuator Limit Switches & Faults (On change)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 24, dataType: 'Bool' },
    ],
    comfortTags: [
      { name: 'Header_Pressure', description: 'Давление в коллекторе (1 с)', mode: 'cyclic', cycleSec: 1, count: 4, dataType: 'Real' },
      { name: 'Tank_Level', description: 'Уровни в резервуарах (2 с)', mode: 'cyclic', cycleSec: 2, count: 4, dataType: 'Real' },
      { name: 'Pump_Current', description: 'Токи насосов (2 с)', mode: 'cyclic', cycleSec: 2, count: 12, dataType: 'Real' },
      { name: 'Runtime_Hours', description: 'Наработка и счетчики (10 с)', mode: 'cyclic', cycleSec: 10, count: 6, dataType: 'DInt' },
      { name: 'Unit_Status', description: 'Статусы агрегатов (по изм.)', mode: 'onchange', cycleSec: 60, count: 16, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'Header_Pressure', description: 'Header Pressure (1s)', mode: 'cyclic', cycleSec: 1, count: 4, dataType: 'Real' },
      { name: 'Tank_Level', description: 'Tank Levels (2s)', mode: 'cyclic', cycleSec: 2, count: 4, dataType: 'Real' },
      { name: 'Pump_Current', description: 'Pump Motor Currents (2s)', mode: 'cyclic', cycleSec: 2, count: 12, dataType: 'Real' },
      { name: 'Runtime_Hours', description: 'Run Hours & Counters (10s)', mode: 'cyclic', cycleSec: 10, count: 6, dataType: 'DInt' },
      { name: 'Unit_Status', description: 'Unit Status Flags (On change)', mode: 'onchange', cycleSec: 60, count: 16, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Pump_Vibration', description: 'Вибрация подшипников агрегатов (0.5 с Fast)', cycleSec: 0.5, count: 12, archiveType: 'fast', dataType: 'Real' },
      { name: 'Header_Flow', description: 'Давления и расходы коллектора (1 с Fast)', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Daily_Water_Balance', description: 'Баланс водоподачи (5 мин Slow)', cycleSec: 300, count: 30, archiveType: 'slow', dataType: 'Real' },
      { name: 'Pump_RunHours', description: 'Наработка насосных агрегатов (15 мин Slow)', cycleSec: 900, count: 16, archiveType: 'slow', dataType: 'DInt' },
    ],
    proTagsEn: [
      { name: 'Pump_Vibration', description: 'Bearing Vibration Monitoring (0.5s Fast)', cycleSec: 0.5, count: 12, archiveType: 'fast', dataType: 'Real' },
      { name: 'Header_Flow', description: 'Header Pressure & Flow (1s Fast)', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Daily_Water_Balance', description: 'Water Supply Balance (5m Slow)', cycleSec: 300, count: 30, archiveType: 'slow', dataType: 'Real' },
      { name: 'Pump_RunHours', description: 'Pump Running Hours (15m Slow)', cycleSec: 900, count: 16, archiveType: 'slow', dataType: 'DInt' },
    ],
  },
  {
    id: 'boiler_house',
    nameRu: 'Котельная / ИТП',
    nameEn: 'Boiler House / Heating',
    descRu: 'Температуры подачи/обратки, давление газа и теплоносителя, расход пара, отсечные клапаны',
    descEn: 'Supply/return temps, gas/feed pressures, steam flow, and safety shutoff valves',
    icon: 'Flame',
    unifiedTags: [
      { name: 'Steam_Gas_Pressure', description: 'Давление пара и газа в магистрали (0.5 с)', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 8, dataType: 'Real' },
      { name: 'Supply_Return_Temp', description: 'Температуры подачи и обратки контуров (1 с)', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 24, dataType: 'Real' },
      { name: 'Flue_Gas_Temp', description: 'Температура уходящих газов котлов (2 с)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 12, dataType: 'Real' },
      { name: 'Heat_Power_Gcal', description: 'Тепловая мощность и расход (5 с)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 10, dataType: 'Real' },
      { name: 'Shutoff_Valves', description: 'Отсечные электромагнитные клапаны (по изм.)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 32, dataType: 'Bool' },
    ],
    unifiedTagsEn: [
      { name: 'Steam_Gas_Pressure', description: 'Main Steam & Gas Pressure (0.5s)', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 8, dataType: 'Real' },
      { name: 'Supply_Return_Temp', description: 'Loop Supply & Return Temps (1s)', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 24, dataType: 'Real' },
      { name: 'Flue_Gas_Temp', description: 'Boiler Flue Gas Temperature (2s)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 12, dataType: 'Real' },
      { name: 'Heat_Power_Gcal', description: 'Thermal Power & Heat Flow (5s)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 10, dataType: 'Real' },
      { name: 'Shutoff_Valves', description: 'Safety Shutoff Solenoid Valves (On change)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 32, dataType: 'Bool' },
    ],
    comfortTags: [
      { name: 'Boiler_Pressure', description: 'Давления котлов (1 с)', mode: 'cyclic', cycleSec: 1, count: 8, dataType: 'Real' },
      { name: 'Heating_Temp', description: 'Температуры теплосети (2 с)', mode: 'cyclic', cycleSec: 2, count: 16, dataType: 'Real' },
      { name: 'Fuel_Meters', description: 'Учет тепла и газа (10 с)', mode: 'cyclic', cycleSec: 10, count: 8, dataType: 'DInt' },
      { name: 'Safety_Interlocks', description: 'Аварийные блокировки (по изм.)', mode: 'onchange', cycleSec: 60, count: 20, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'Boiler_Pressure', description: 'Boiler Pressures (1s)', mode: 'cyclic', cycleSec: 1, count: 8, dataType: 'Real' },
      { name: 'Heating_Temp', description: 'District Heating Temps (2s)', mode: 'cyclic', cycleSec: 2, count: 16, dataType: 'Real' },
      { name: 'Fuel_Meters', description: 'Heat & Gas Metering (10s)', mode: 'cyclic', cycleSec: 10, count: 8, dataType: 'DInt' },
      { name: 'Safety_Interlocks', description: 'Safety Interlocks (On change)', mode: 'onchange', cycleSec: 60, count: 20, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Combustion_PID', description: 'ПИД-регуляторы горения и давления (0.5 с Fast)', cycleSec: 0.5, count: 24, archiveType: 'fast', dataType: 'Real' },
      { name: 'Boiler_Temps', description: 'Температурные профили котлов (2 с Fast)', cycleSec: 2, count: 48, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fuel_Consumption', description: 'Архивы расхода топлива (5 мин Slow)', cycleSec: 300, count: 40, archiveType: 'slow', dataType: 'Real' },
      { name: 'Thermal_Efficiency', description: 'КПД и тепловые потери (15 мин Slow)', cycleSec: 900, count: 20, archiveType: 'slow', dataType: 'Real' },
    ],
    proTagsEn: [
      { name: 'Combustion_PID', description: 'Combustion & Pressure PIDs (0.5s Fast)', cycleSec: 0.5, count: 24, archiveType: 'fast', dataType: 'Real' },
      { name: 'Boiler_Temps', description: 'Boiler Thermal Profiles (2s Fast)', cycleSec: 2, count: 48, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fuel_Consumption', description: 'Fuel Consumption Logs (5m Slow)', cycleSec: 300, count: 40, archiveType: 'slow', dataType: 'Real' },
      { name: 'Thermal_Efficiency', description: 'Efficiency & Heat Loss (15m Slow)', cycleSec: 900, count: 20, archiveType: 'slow', dataType: 'Real' },
    ],
  },
  {
    id: 'pharma_gmp',
    nameRu: 'Фармацевтика / GMP (21 CFR)',
    nameEn: 'Pharmaceutical / GMP (21 CFR)',
    descRu: 'Перепады давления чистых помещений, автоклавы, циклы CIP/SIP и обязательный Audit Trail',
    descEn: 'Cleanroom differential pressures, autoclaves, CIP/SIP cycles, and mandatory Audit Trail',
    icon: 'ShieldCheck',
    enableAudit: true,
    unifiedTags: [
      { name: 'Autoclave_Temp', description: 'Температура стерилизации автоклава (1 с)', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 16, dataType: 'Real' },
      { name: 'Cleanroom_dP', description: 'Перепад давления в чистых зонах (2 с)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 24, dataType: 'Real' },
      { name: 'Cleanroom_RH', description: 'Относительная влажность и точка росы (5 с)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 16, dataType: 'Real' },
      { name: 'Batch_Signatures', description: 'Электронные подписи рецептов (по изм.)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 50, dataType: 'String' },
    ],
    unifiedTagsEn: [
      { name: 'Autoclave_Temp', description: 'Autoclave Sterilization Temp (1s)', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 16, dataType: 'Real' },
      { name: 'Cleanroom_dP', description: 'Cleanroom Differential Pressure (2s)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 24, dataType: 'Real' },
      { name: 'Cleanroom_RH', description: 'Relative Humidity & Dew Point (5s)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 16, dataType: 'Real' },
      { name: 'Batch_Signatures', description: 'Electronic Recipe Signatures (On change)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 50, dataType: 'String' },
    ],
    comfortTags: [
      { name: 'Zone_Temp', description: 'Температура чистой зоны (1 с)', mode: 'cyclic', cycleSec: 1, count: 10, dataType: 'Real' },
      { name: 'Airlock_dP', description: 'Давление в шлюзах (2 с)', mode: 'cyclic', cycleSec: 2, count: 12, dataType: 'Real' },
      { name: 'CIP_State', description: 'Статусы циклов мойки CIP (по изм.)', mode: 'onchange', cycleSec: 60, count: 20, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'Zone_Temp', description: 'Clean Zone Temperature (1s)', mode: 'cyclic', cycleSec: 1, count: 10, dataType: 'Real' },
      { name: 'Airlock_dP', description: 'Airlock Pressures (2s)', mode: 'cyclic', cycleSec: 2, count: 12, dataType: 'Real' },
      { name: 'CIP_State', description: 'CIP Wash Cycle States (On change)', mode: 'onchange', cycleSec: 60, count: 20, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Batch_CPP', description: 'Критические параметры батча (0.5 с Fast)', cycleSec: 0.5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Sterile_Air_dP', description: 'Давление стерильного воздуха (1 с Fast)', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'GradeAB_Climate', description: 'Климат зон класса A/B (5 мин Slow)', cycleSec: 300, count: 60, archiveType: 'slow', dataType: 'Real' },
      { name: 'Batch_LongTerm', description: 'Долговременный архив партий (15 мин Slow)', cycleSec: 900, count: 40, archiveType: 'slow', dataType: 'String' },
    ],
    proTagsEn: [
      { name: 'Batch_CPP', description: 'Critical Process Parameters (0.5s Fast)', cycleSec: 0.5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Sterile_Air_dP', description: 'Sterile Air Pressure (1s Fast)', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'GradeAB_Climate', description: 'Grade A/B Room Climate (5m Slow)', cycleSec: 300, count: 60, archiveType: 'slow', dataType: 'Real' },
      { name: 'Batch_LongTerm', description: 'Long-Term Batch Records (15m Slow)', cycleSec: 900, count: 40, archiveType: 'slow', dataType: 'String' },
    ],
  },
  {
    id: 'hvac_vent',
    nameRu: 'Вентиляция и климат (HVAC)',
    nameEn: 'Ventilation & Climate (HVAC)',
    descRu: 'Температуры притока/вытяжки, заслонки рекуперации, перепады на фильтрах, ЧРП вентиляторов',
    descEn: 'Supply/exhaust air temps, recovery dampers, filter dP switches, fan VFD speeds',
    icon: 'Wind',
    unifiedTags: [
      { name: 'Supply_Exhaust_Temp', description: 'Температура приточного и вытяжного воздуха (2 с)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 16, dataType: 'Real' },
      { name: 'Damper_Pos', description: 'Положение воздушных заслонок 0-100% (5 с)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 12, dataType: 'Real' },
      { name: 'Fan_VFD_Speed', description: 'Скорость и ток ЧРП вентиляторов (5 с)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 8, dataType: 'Real' },
      { name: 'Filter_dP_Switch', description: 'Засорение фильтров и датчики протока (по изм.)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 20, dataType: 'Bool' },
    ],
    unifiedTagsEn: [
      { name: 'Supply_Exhaust_Temp', description: 'Supply & Exhaust Air Temps (2s)', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 16, dataType: 'Real' },
      { name: 'Damper_Pos', description: 'Air Damper Position 0-100% (5s)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 12, dataType: 'Real' },
      { name: 'Fan_VFD_Speed', description: 'Fan VFD Speed & Current (5s)', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 8, dataType: 'Real' },
      { name: 'Filter_dP_Switch', description: 'Filter Clog & Airflow Switches (On change)', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 20, dataType: 'Bool' },
    ],
    comfortTags: [
      { name: 'AHU_Temp', description: 'Температуры приточных установок (2 с)', mode: 'cyclic', cycleSec: 2, count: 12, dataType: 'Real' },
      { name: 'Valve_Opening', description: 'Процент открытия клапанов КЗР (5 с)', mode: 'cyclic', cycleSec: 5, count: 8, dataType: 'Real' },
      { name: 'Filter_dP', description: 'Перепады давления фильтров (по изм.)', mode: 'onchange', cycleSec: 60, count: 14, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'AHU_Temp', description: 'AHU Supply Temperatures (2s)', mode: 'cyclic', cycleSec: 2, count: 12, dataType: 'Real' },
      { name: 'Valve_Opening', description: 'Control Valve Opening % (5s)', mode: 'cyclic', cycleSec: 5, count: 8, dataType: 'Real' },
      { name: 'Filter_dP', description: 'Filter Differential Pressure (On change)', mode: 'onchange', cycleSec: 60, count: 14, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Duct_Temp_PID', description: 'ПИД-регулирование температуры каналов (1 с Fast)', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fan_Power_VFD', description: 'Частота и энергопотребление вентиляторов (5 с Fast)', cycleSec: 5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Energy_Efficiency', description: 'Графики энергоэффективности (5 мин Slow)', cycleSec: 300, count: 50, archiveType: 'slow', dataType: 'Real' },
    ],
    proTagsEn: [
      { name: 'Duct_Temp_PID', description: 'Duct Temperature PID Loops (1s Fast)', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fan_Power_VFD', description: 'Fan Frequency & Power (5s Fast)', cycleSec: 5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Energy_Efficiency', description: 'Energy Efficiency Trends (5m Slow)', cycleSec: 300, count: 50, archiveType: 'slow', dataType: 'Real' },
    ],
  },
];

export function getPresetUnifiedTags(preset: IndustryPreset, lang: Language): UnifiedTag[] {
  const source = lang === 'en' ? preset.unifiedTagsEn : preset.unifiedTags;
  return source.map((t) => ({ ...t, id: createId(preset.id) }));
}

export function getPresetComfortTags(preset: IndustryPreset, lang: Language): ComfortTag[] {
  const source = lang === 'en' ? preset.comfortTagsEn : preset.comfortTags;
  return source.map((t) => ({ ...t, id: createId(preset.id) }));
}

export function getPresetProTags(preset: IndustryPreset, lang: Language): ProfessionalTag[] {
  const source = lang === 'en' ? preset.proTagsEn : preset.proTags;
  return source.map((t) => ({ ...t, id: createId(preset.id) }));
}

export function getPresetMasterTags(preset: IndustryPreset, lang: Language): MasterLoggingTag[] {
  const source = lang === 'en' ? preset.unifiedTagsEn : preset.unifiedTags;
  return source.map((t, idx) => ({
    id: createId(preset.id),
    name: t.name || `${preset.id}_Tag_${idx + 1}`,
    processTag: `PLC1_${t.name || `Tag_${idx + 1}`}_DB.value`,
    description: t.description,
    dataType: t.dataType,
    loggingMode: t.mode,
    cycleSec: t.cycleSec,
    cycleFactor: 1,
    limitScope: 'no_limits',
    smoothingMode: t.mode === 'cyclic' ? 'value' : 'no_smoothing',
    smoothingDelta: t.mode === 'cyclic' ? 0.5 : undefined,
    compressionMode: 'no_compression',
    count: t.count,
    targetLogName: 'Trend_Logs',
  }));
}
