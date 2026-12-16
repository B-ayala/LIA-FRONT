const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const MS_PER_SECOND = 1000;

const plural = (count: number, singular: string, pluralForm: string) =>
  `${count} ${count === 1 ? singular : pluralForm}`;

/** "4 horas y 58 minutos", "45 minutos", "menos de un minuto". */
export const formatTimeLeft = (seconds: number): string => {
  const totalMinutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  if (totalMinutes < 1) return 'menos de un minuto';
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  if (hours === 0) return plural(minutes, 'minuto', 'minutos');
  const hoursText = plural(hours, 'hora', 'horas');
  return minutes === 0 ? hoursText : `${hoursText} y ${plural(minutes, 'minuto', 'minutos')}`;
};

/**
 * Hora local de vencimiento ("18:42"). Se calcula desde los segundos que informa el backend
 * y no desde una fecha absoluta, así un reloj del dispositivo desfasado no corre el plazo.
 */
export const formatDeadlineClock = (seconds: number, now: number = Date.now()): string =>
  new Date(now + seconds * MS_PER_SECOND).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
