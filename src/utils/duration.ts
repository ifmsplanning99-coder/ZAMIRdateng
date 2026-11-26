/**
 * Maintenance Order Duration Calculation and Date/Time Cleaning Utilities
 */

/**
 * Normalizes any date string (e.g., 29/11/2026, 2026-11-29, 29-11-26) to DD/MM/YYYY
 */
export function normalizeDate(input: string): string {
  if (!input) return getTodayFormatted();
  const trimmed = input.trim();

  // If already DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }

  // Handle YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
  }

  // Handle DD-MM-YYYY or DD.MM.YYYY
  const dmMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmMatch) {
    let [, day, month, year] = dmMatch;
    if (year.length === 2) {
      year = `20${year}`;
    }
    return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
  }

  // Handle DD/MM (infer current year)
  const shortMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})$/);
  if (shortMatch) {
    const [, day, month] = shortMatch;
    const year = new Date().getFullYear();
    return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
  }

  return trimmed;
}

/**
 * Normalizes time string to HH:mm (24-hour format)
 */
export function normalizeTime(input: string): string {
  if (!input) return '08:00';
  let trimmed = input.trim();

  // Handle formats like 8:00, 08:00, 8.15, 0815
  if (/^\d{4}$/.test(trimmed)) {
    trimmed = `${trimmed.slice(0, 2)}:${trimmed.slice(2)}`;
  }
  trimmed = trimmed.replace('.', ':');

  const match = trimmed.match(/^(\d{1,2}):(\d{1,2})/);
  if (match) {
    const hours = Math.min(23, Math.max(0, parseInt(match[1], 10)));
    const minutes = Math.min(59, Math.max(0, parseInt(match[2], 10)));
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  return trimmed || '08:00';
}

/**
 * Returns today's date formatted as DD/MM/YYYY
 */
export function getTodayFormatted(): string {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Calculates Duration Hours = (Finish DateTime - Start DateTime)
 * Displayed in decimal hours (e.g. 0.25, 0.50, 1.50)
 */
export function calculateDurationHours(
  startDateStr: string,
  startTimeStr: string,
  finishDateStr: string,
  finishTimeStr: string
): number {
  try {
    const normStart = normalizeTime(startTimeStr);
    const normFinish = normalizeTime(finishTimeStr);

    const [sHour, sMin] = normStart.split(':').map((v) => parseInt(v, 10));
    const [fHour, fMin] = normFinish.split(':').map((v) => parseInt(v, 10));

    if (isNaN(sHour) || isNaN(sMin) || isNaN(fHour) || isNaN(fMin)) {
      return 0.25;
    }

    const startMinutes = sHour * 60 + sMin;
    let finishMinutes = fHour * 60 + fMin;

    // Check if dates are provided and different
    const normStartDate = normalizeDate(startDateStr);
    const normFinishDate = normalizeDate(finishDateStr);

    if (normStartDate !== normFinishDate && normStartDate && normFinishDate) {
      const [sD, sM, sY] = normStartDate.split('/').map(Number);
      const [fD, fM, fY] = normFinishDate.split('/').map(Number);
      const sDateObj = new Date(sY, sM - 1, sD, sHour, sMin);
      const fDateObj = new Date(fY, fM - 1, fD, fHour, fMin);
      const diffMs = fDateObj.getTime() - sDateObj.getTime();
      if (diffMs > 0) {
        const hours = diffMs / (1000 * 60 * 60);
        return Math.round(hours * 100) / 100;
      }
    }

    // Same date or fallback: handle overnight rollover (e.g., 23:30 -> 01:00)
    if (finishMinutes < startMinutes) {
      finishMinutes += 24 * 60;
    }

    const diffMinutes = finishMinutes - startMinutes;
    const decimalHours = diffMinutes / 60;

    // Round to 2 decimal places
    return Math.round(decimalHours * 100) / 100;
  } catch (err) {
    console.warn('Error calculating duration hours:', err);
    return 0.25;
  }
}

/**
 * Format decimal hours nicely (e.g., 1.50, 0.25)
 */
export function formatDecimalHours(hours: number): string {
  if (isNaN(hours) || hours === null || hours === undefined) return '0.00';
  return hours.toFixed(2);
}
