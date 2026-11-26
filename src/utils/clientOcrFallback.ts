import Tesseract from 'tesseract.js';
import { calculateDurationHours, normalizeDate, normalizeTime } from './duration';

export interface OcrExtractedPayload {
  moNumber: string;
  equipmentDescription: string;
  taskListName: string;
  workCenter: string;
  completedByName: string;
  completedById: string;
  secondaryId: string;
  ocrMode: 'gemini' | 'local-tesseract';
  operations: Array<{
    operationNumber: string;
    description?: string;
    startDate: string;
    startTime: string;
    finishDate: string;
    finishTime: string;
    totalHours: number;
    id1: string;
    id2: string;
    id3: string;
  }>;
}

function getTodayFormatted(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export async function runClientTesseractOCR(imageDataUrl: string): Promise<OcrExtractedPayload> {
  const result = await Tesseract.recognize(imageDataUrl, 'eng');
  const text = result?.data?.text || '';
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract MO Number (8-12 digits, often starting with 210 or 112)
  const moLabeledMatch = text.match(/(?:MAINTENANCE\s*ORDER|MO\s*(?:NO|NUMBER|#)?|ORDER)\s*[:\-]?\s*(\d{8,12})/i);
  const moFallbackMatch = text.match(/\b(210\d{9}|\d{9,12})\b/);
  const moNumber = moLabeledMatch?.[1] || moFallbackMatch?.[1] || '';

  // Extract Equipment Description
  const eqLineIndex = lines.findIndex((l) => /EQUIPMENT/i.test(l));
  let equipmentDescription = 'Maintenance Equipment';
  if (eqLineIndex !== -1) {
    const inlineVal = lines[eqLineIndex].replace(/.*EQUIPMENT[^:]*:?\s*/i, '').trim();
    equipmentDescription = inlineVal.length > 3 ? inlineVal : lines[eqLineIndex + 1] || equipmentDescription;
  }

  // Extract Task List
  const taskLineIndex = lines.findIndex((l) => /TASK\s*LIST/i.test(l));
  let taskListName = 'PM Inspection';
  if (taskLineIndex !== -1) {
    const inlineVal = lines[taskLineIndex].replace(/.*TASK\s*LIST[^:]*:?\s*/i, '').trim();
    taskListName = inlineVal.length > 3 ? inlineVal : lines[taskLineIndex + 1] || taskListName;
  }

  // Extract Work Center
  const wcMatch = text.match(/\b(MECH-\d+|HEAVY-\d+|PLANT-[A-Z0-9]+|ELEC-\d+|FS8[A-Z0-9]+)\b/i);
  const workCenter = wcMatch ? wcMatch[1].toUpperCase() : 'MECH-01';

  // Extract Completed By IDs (ID#1 & ID#2)
  const completedSectionMatch = text.match(/COMPLETED\s*BY[\s\S]{0,220}/i);
  const completedBlock = completedSectionMatch ? completedSectionMatch[0] : text;
  const empMatches = [...completedBlock.matchAll(/\b(EMP-\d{3,6}|\d{5,7})\b/gi)].map((m) => m[1].toUpperCase());
  const uniqueIds = Array.from(new Set(empMatches.filter((id) => id !== moNumber)));

  const completedById = uniqueIds[0] || '';
  const secondaryId = uniqueIds[1] || '';

  const nameMatch = completedBlock.match(/NAME\s*[:\-]?\s*([A-Za-z .'-]{3,35})/i);
  const completedByName = nameMatch ? nameMatch[1].trim() : 'Technician';

  // Extract operation rows with dates & times
  const dateRegex = /\b(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})\b/g;
  const timeRegex = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g;
  const todayStr = getTodayFormatted();

  const operations: OcrExtractedPayload['operations'] = [];

  for (const line of lines) {
    const opMatch = line.match(/^\s*(00[1-9]0|0[1-9]00|[1-9]0)\b/);
    if (!opMatch) continue;

    const dates = [...line.matchAll(dateRegex)].map((m) => normalizeDate(m[1]));
    const times = [...line.matchAll(timeRegex)].map((m) => normalizeTime(`${m[1]}:${m[2]}`));

    const startDate = dates[0] || todayStr;
    const finishDate = dates[1] || dates[0] || todayStr;
    const startTime = times[0] || '08:00';
    const finishTime = times[1] || '08:15';
    const totalHours = calculateDurationHours(startDate, startTime, finishDate, finishTime);

    operations.push({
      operationNumber: opMatch[1].padStart(4, '0'),
      description: line.replace(opMatch[0], '').trim(),
      startDate,
      startTime,
      finishDate,
      finishTime,
      totalHours: Number((totalHours > 0 ? totalHours : 0.25).toFixed(2)),
      id1: completedById,
      id2: secondaryId,
      id3: '',
    });
  }

  if (operations.length === 0) {
    const allDates = [...text.matchAll(dateRegex)].map((m) => normalizeDate(m[1]));
    const allTimes = [...text.matchAll(timeRegex)].map((m) => normalizeTime(`${m[1]}:${m[2]}`));
    const startDate = allDates[0] || todayStr;
    const finishDate = allDates[1] || allDates[0] || todayStr;
    const startTime = allTimes[0] || '08:00';
    const finishTime = allTimes[1] || '08:15';
    const totalHours = calculateDurationHours(startDate, startTime, finishDate, finishTime);

    operations.push({
      operationNumber: '0010',
      description: 'Maintenance Operation',
      startDate,
      startTime,
      finishDate,
      finishTime,
      totalHours: Number((totalHours > 0 ? totalHours : 0.25).toFixed(2)),
      id1: completedById,
      id2: secondaryId,
      id3: '',
    });
  }

  return {
    moNumber,
    equipmentDescription,
    taskListName,
    workCenter,
    completedByName,
    completedById,
    secondaryId,
    ocrMode: 'local-tesseract',
    operations,
  };
}
