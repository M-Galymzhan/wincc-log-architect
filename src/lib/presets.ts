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
      { name: 'Header_Pressure', description: 'Давление в напорном коллекторе', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 6, dataType: 'Real' },
      { name: 'Sump_Level', description: 'Уровни в приемном резервуаре', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 4, dataType: 'Real' },
      { name: 'Pump_Current_Temp', description: 'Токи и температуры обмоток насосов', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 18, dataType: 'Real' },
      { name: 'Flow_Totalizer', description: 'Суточные счетчики расходомеров', mode: 'cyclic', cycleSec: 10, entriesPerSec: 0.1, count: 8, dataType: 'DInt' },
      { name: 'Valve_Status', description: 'Концевики и аварии задвижек', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 24, dataType: 'Bool' },
    ],
    unifiedTagsEn: [
      { name: 'Header_Pressure', description: 'Discharge Header Pressure', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 6, dataType: 'Real' },
      { name: 'Sump_Level', description: 'Wet Well Sump Levels', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 4, dataType: 'Real' },
      { name: 'Pump_Current_Temp', description: 'Pump Currents & Winding Temps', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 18, dataType: 'Real' },
      { name: 'Flow_Totalizer', description: 'Daily Flow Totalizers', mode: 'cyclic', cycleSec: 10, entriesPerSec: 0.1, count: 8, dataType: 'DInt' },
      { name: 'Valve_Status', description: 'Actuator Limit Switches & Faults', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 24, dataType: 'Bool' },
    ],
    comfortTags: [
      { name: 'Header_Pressure', description: 'Давление в коллекторе', mode: 'cyclic', cycleSec: 60, count: 4, dataType: 'Real' },
      { name: 'Tank_Level', description: 'Уровни в резервуарах', mode: 'cyclic', cycleSec: 120, count: 4, dataType: 'Real' },
      { name: 'Pump_Current', description: 'Токи насосов', mode: 'cyclic', cycleSec: 120, count: 12, dataType: 'Real' },
      { name: 'Runtime_Hours', description: 'Наработка и счетчики', mode: 'cyclic', cycleSec: 600, count: 6, dataType: 'DInt' },
      { name: 'Unit_Status', description: 'Статусы агрегатов', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 16, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'Header_Pressure', description: 'Header Pressure', mode: 'cyclic', cycleSec: 60, count: 4, dataType: 'Real' },
      { name: 'Tank_Level', description: 'Tank Levels', mode: 'cyclic', cycleSec: 120, count: 4, dataType: 'Real' },
      { name: 'Pump_Current', description: 'Pump Motor Currents', mode: 'cyclic', cycleSec: 120, count: 12, dataType: 'Real' },
      { name: 'Runtime_Hours', description: 'Run Hours & Counters', mode: 'cyclic', cycleSec: 600, count: 6, dataType: 'DInt' },
      { name: 'Unit_Status', description: 'Unit Status Flags', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 16, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Pump_Vibration', description: 'Вибрация подшипников агрегатов', cycleSec: 0.5, count: 12, archiveType: 'fast', dataType: 'Real' },
      { name: 'Header_Flow', description: 'Давления и расходы коллектора', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Daily_Water_Balance', description: 'Баланс водоподачи', cycleSec: 300, count: 30, archiveType: 'slow', dataType: 'Real' },
      { name: 'Pump_RunHours', description: 'Наработка насосных агрегатов', cycleSec: 900, count: 16, archiveType: 'slow', dataType: 'DInt' },
    ],
    proTagsEn: [
      { name: 'Pump_Vibration', description: 'Bearing Vibration Monitoring', cycleSec: 0.5, count: 12, archiveType: 'fast', dataType: 'Real' },
      { name: 'Header_Flow', description: 'Header Pressure & Flow', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Daily_Water_Balance', description: 'Water Supply Balance', cycleSec: 300, count: 30, archiveType: 'slow', dataType: 'Real' },
      { name: 'Pump_RunHours', description: 'Pump Running Hours', cycleSec: 900, count: 16, archiveType: 'slow', dataType: 'DInt' },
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
      { name: 'Steam_Gas_Pressure', description: 'Давление пара и газа в магистрали', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 8, dataType: 'Real' },
      { name: 'Supply_Return_Temp', description: 'Температуры подачи и обратки контуров', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 24, dataType: 'Real' },
      { name: 'Flue_Gas_Temp', description: 'Температура уходящих газов котлов', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 12, dataType: 'Real' },
      { name: 'Heat_Power_Gcal', description: 'Тепловая мощность и расход', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 10, dataType: 'Real' },
      { name: 'Shutoff_Valves', description: 'Отсечные электромагнитные клапаны', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 32, dataType: 'Bool' },
    ],
    unifiedTagsEn: [
      { name: 'Steam_Gas_Pressure', description: 'Main Steam & Gas Pressure', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 8, dataType: 'Real' },
      { name: 'Supply_Return_Temp', description: 'Loop Supply & Return Temps', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 24, dataType: 'Real' },
      { name: 'Flue_Gas_Temp', description: 'Boiler Flue Gas Temperature', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 12, dataType: 'Real' },
      { name: 'Heat_Power_Gcal', description: 'Thermal Power & Heat Flow', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 10, dataType: 'Real' },
      { name: 'Shutoff_Valves', description: 'Safety Shutoff Solenoid Valves', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 32, dataType: 'Bool' },
    ],
    comfortTags: [
      { name: 'Boiler_Pressure', description: 'Давления котлов', mode: 'cyclic', cycleSec: 60, count: 8, dataType: 'Real' },
      { name: 'Heating_Temp', description: 'Температуры теплосети', mode: 'cyclic', cycleSec: 120, count: 16, dataType: 'Real' },
      { name: 'Fuel_Meters', description: 'Учет тепла и газа', mode: 'cyclic', cycleSec: 600, count: 8, dataType: 'DInt' },
      { name: 'Safety_Interlocks', description: 'Аварийные блокировки', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 20, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'Boiler_Pressure', description: 'Boiler Pressures', mode: 'cyclic', cycleSec: 60, count: 8, dataType: 'Real' },
      { name: 'Heating_Temp', description: 'District Heating Temps', mode: 'cyclic', cycleSec: 120, count: 16, dataType: 'Real' },
      { name: 'Fuel_Meters', description: 'Heat & Gas Metering', mode: 'cyclic', cycleSec: 600, count: 8, dataType: 'DInt' },
      { name: 'Safety_Interlocks', description: 'Safety Interlocks', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 20, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Combustion_PID', description: 'ПИД-регуляторы горения и давления', cycleSec: 0.5, count: 24, archiveType: 'fast', dataType: 'Real' },
      { name: 'Boiler_Temps', description: 'Температурные профили котлов', cycleSec: 2, count: 48, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fuel_Consumption', description: 'Архивы расхода топлива', cycleSec: 300, count: 40, archiveType: 'slow', dataType: 'Real' },
      { name: 'Thermal_Efficiency', description: 'КПД и тепловые потери', cycleSec: 900, count: 20, archiveType: 'slow', dataType: 'Real' },
    ],
    proTagsEn: [
      { name: 'Combustion_PID', description: 'Combustion & Pressure PIDs', cycleSec: 0.5, count: 24, archiveType: 'fast', dataType: 'Real' },
      { name: 'Boiler_Temps', description: 'Boiler Thermal Profiles', cycleSec: 2, count: 48, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fuel_Consumption', description: 'Fuel Consumption Logs', cycleSec: 300, count: 40, archiveType: 'slow', dataType: 'Real' },
      { name: 'Thermal_Efficiency', description: 'Efficiency & Heat Loss', cycleSec: 900, count: 20, archiveType: 'slow', dataType: 'Real' },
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
      { name: 'Autoclave_Temp', description: 'Температура стерилизации автоклава', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 16, dataType: 'Real' },
      { name: 'Cleanroom_dP', description: 'Перепад давления в чистых зонах', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 24, dataType: 'Real' },
      { name: 'Cleanroom_RH', description: 'Относительная влажность и точка росы', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 16, dataType: 'Real' },
      { name: 'Batch_Signatures', description: 'Электронные подписи рецептов', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 50, dataType: 'String' },
    ],
    unifiedTagsEn: [
      { name: 'Autoclave_Temp', description: 'Autoclave Sterilization Temp', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 16, dataType: 'Real' },
      { name: 'Cleanroom_dP', description: 'Cleanroom Differential Pressure', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 24, dataType: 'Real' },
      { name: 'Cleanroom_RH', description: 'Relative Humidity & Dew Point', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 16, dataType: 'Real' },
      { name: 'Batch_Signatures', description: 'Electronic Recipe Signatures', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 50, dataType: 'String' },
    ],
    comfortTags: [
      { name: 'Zone_Temp', description: 'Температура чистой зоны', mode: 'cyclic', cycleSec: 60, count: 10, dataType: 'Real' },
      { name: 'Airlock_dP', description: 'Давление в шлюзах', mode: 'cyclic', cycleSec: 120, count: 12, dataType: 'Real' },
      { name: 'CIP_State', description: 'Статусы циклов мойки CIP', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 20, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'Zone_Temp', description: 'Clean Zone Temperature', mode: 'cyclic', cycleSec: 60, count: 10, dataType: 'Real' },
      { name: 'Airlock_dP', description: 'Airlock Pressures', mode: 'cyclic', cycleSec: 120, count: 12, dataType: 'Real' },
      { name: 'CIP_State', description: 'CIP Wash Cycle States', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 20, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Batch_CPP', description: 'Критические параметры батча', cycleSec: 0.5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Sterile_Air_dP', description: 'Давление стерильного воздуха', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'GradeAB_Climate', description: 'Климат зон класса A/B', cycleSec: 300, count: 60, archiveType: 'slow', dataType: 'Real' },
      { name: 'Batch_LongTerm', description: 'Долговременный архив партий', cycleSec: 900, count: 40, archiveType: 'slow', dataType: 'String' },
    ],
    proTagsEn: [
      { name: 'Batch_CPP', description: 'Critical Process Parameters', cycleSec: 0.5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Sterile_Air_dP', description: 'Sterile Air Pressure', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'GradeAB_Climate', description: 'Grade A/B Room Climate', cycleSec: 300, count: 60, archiveType: 'slow', dataType: 'Real' },
      { name: 'Batch_LongTerm', description: 'Long-Term Batch Records', cycleSec: 900, count: 40, archiveType: 'slow', dataType: 'String' },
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
      { name: 'Supply_Exhaust_Temp', description: 'Температура приточного и вытяжного воздуха', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 16, dataType: 'Real' },
      { name: 'Damper_Pos', description: 'Положение воздушных заслонок 0-100%', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 12, dataType: 'Real' },
      { name: 'Fan_VFD_Speed', description: 'Скорость и ток ЧРП вентиляторов', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 8, dataType: 'Real' },
      { name: 'Filter_dP_Switch', description: 'Засорение фильтров и датчики протока', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 20, dataType: 'Bool' },
    ],
    unifiedTagsEn: [
      { name: 'Supply_Exhaust_Temp', description: 'Supply & Exhaust Air Temps', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 16, dataType: 'Real' },
      { name: 'Damper_Pos', description: 'Air Damper Position 0-100%', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 12, dataType: 'Real' },
      { name: 'Fan_VFD_Speed', description: 'Fan VFD Speed & Current', mode: 'cyclic', cycleSec: 5, entriesPerSec: 0.2, count: 8, dataType: 'Real' },
      { name: 'Filter_dP_Switch', description: 'Filter Clog & Airflow Switches', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0167, count: 20, dataType: 'Bool' },
    ],
    comfortTags: [
      { name: 'AHU_Temp', description: 'Температуры приточных установок', mode: 'cyclic', cycleSec: 120, count: 12, dataType: 'Real' },
      { name: 'Valve_Opening', description: 'Процент открытия клапанов КЗР', mode: 'cyclic', cycleSec: 300, count: 8, dataType: 'Real' },
      { name: 'Filter_dP', description: 'Перепады давления фильтров', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 14, dataType: 'Bool' },
    ],
    comfortTagsEn: [
      { name: 'AHU_Temp', description: 'AHU Supply Temperatures', mode: 'cyclic', cycleSec: 120, count: 12, dataType: 'Real' },
      { name: 'Valve_Opening', description: 'Control Valve Opening %', mode: 'cyclic', cycleSec: 300, count: 8, dataType: 'Real' },
      { name: 'Filter_dP', description: 'Filter Differential Pressure', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.0005, count: 14, dataType: 'Bool' },
    ],
    proTags: [
      { name: 'Duct_Temp_PID', description: 'ПИД-регулирование температуры каналов', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fan_Power_VFD', description: 'Частота и энергопотребление вентиляторов', cycleSec: 5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Energy_Efficiency', description: 'Графики энергоэффективности', cycleSec: 300, count: 50, archiveType: 'slow', dataType: 'Real' },
    ],
    proTagsEn: [
      { name: 'Duct_Temp_PID', description: 'Duct Temperature PID Loops', cycleSec: 1, count: 20, archiveType: 'fast', dataType: 'Real' },
      { name: 'Fan_Power_VFD', description: 'Fan Frequency & Power', cycleSec: 5, count: 30, archiveType: 'fast', dataType: 'Real' },
      { name: 'Energy_Efficiency', description: 'Energy Efficiency Trends', cycleSec: 300, count: 50, archiveType: 'slow', dataType: 'Real' },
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
