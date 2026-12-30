/** True while the list still holds exactly the tags a new visitor starts with. */
export function isStarterList<T extends object>(items: T[], starter: T[]): boolean {
  return (
    items.length === starter.length &&
    starter.every((example, index) =>
      (Object.keys(example) as (keyof T)[]).every((key) => items[index][key] === example[key])
    )
  );
}

/** Removes the example alarm signals; a list the user has changed stays as it is. */
export function withoutStarterAlarms<A extends object, T extends { alarmTags?: A[] }>(
  config: T,
  starter: T
): T {
  return isStarterList<A>(config.alarmTags ?? [], starter.alarmTags ?? [])
    ? { ...config, alarmTags: [] }
    : config;
}
