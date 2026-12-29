import type { Isa18AlarmAssessment } from '../types';

const TIERS: Record<
  Isa18AlarmAssessment['status'],
  Pick<Isa18AlarmAssessment, 'labelRu' | 'labelEn' | 'descRu' | 'descEn'>
> = {
  acceptable: {
    labelRu: 'Штатная нагрузка (до 6 алармов/ч)',
    labelEn: 'Acceptable (up to 6 alarms/hr)',
    descRu: 'В пределах нормы ISA-18.2 / EEMUA 191: не больше 1 аларма за 10 минут.',
    descEn: 'Within the ISA-18.2 / EEMUA 191 target: at most 1 alarm per 10 minutes.',
  },
  manageable: {
    labelRu: 'Умеренная нагрузка (6-12/ч)',
    labelEn: 'Manageable (6-12/hr)',
    descRu: '1-2 аларма за 10 минут. Проверьте дребезжащие сигналы.',
    descEn: '1-2 alarms per 10 minutes. Review chattering signals.',
  },
  demanding: {
    labelRu: 'Высокая нагрузка (12-30/ч)',
    labelEn: 'Demanding (12-30/hr)',
    descRu: '2-5 алармов за 10 минут. Риск перегрузки оператора при авариях.',
    descEn: '2-5 alarms per 10 minutes. Risk of operator overload during plant upsets.',
  },
  overload: {
    labelRu: 'Перегрузка оператора (>30/ч)',
    labelEn: 'Operator overload (>30/hr)',
    descRu: 'Больше 5 алармов за 10 минут в среднем. Нужна рационализация и подавление дребезга.',
    descEn: 'More than 5 alarms per 10 minutes on average. Alarm rationalization is required.',
  },
};

/** ISA-18.2 / EEMUA 191 operator load shared by all three platforms. */
export function assessIsa18(totalAlarmsPerDay: number): Isa18AlarmAssessment {
  const alarmsPerHour = Math.round((totalAlarmsPerDay / 24) * 10) / 10;
  const status: Isa18AlarmAssessment['status'] =
    alarmsPerHour > 30
      ? 'overload'
      : alarmsPerHour > 12
        ? 'demanding'
        : alarmsPerHour > 6
          ? 'manageable'
          : 'acceptable';
  return { totalAlarmsPerDay, alarmsPerHour, status, ...TIERS[status] };
}
