function wallParts(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`;
}
export function localTime(instant: string, timeZone: string) {
  return wallParts(new Date(instant), timeZone).slice(11);
}
export function zonedInstant(date: string, time: string, timeZone: string) {
  const target = `${date}T${time.length === 5 ? time + ':00' : time}`;
  const naive = new Date(target + 'Z').getTime();
  if (!Number.isFinite(naive)) throw new Error('Enter a valid start and end time.');
  // Observe nearby offsets rather than assuming the browser's timezone or a fixed UTC offset.
  const offsets = new Set<number>();
  for (let hours = -36; hours <= 36; hours += 6) {
    const candidate = new Date(naive + hours * 3600000);
    offsets.add(new Date(wallParts(candidate, timeZone) + 'Z').getTime() - candidate.getTime());
  }
  const matches = [...offsets]
    .map((offset) => new Date(naive - offset))
    .filter((candidate) => wallParts(candidate, timeZone) === target);
  if (!matches.length)
    throw new Error(
      'This time does not exist in the Trip timezone because the clocks change. Choose another time.',
    );
  if (matches.length > 1)
    throw new Error(
      'This time occurs twice in the Trip timezone because the clocks change. Choose an unambiguous time.',
    );
  return matches[0].toISOString();
}
