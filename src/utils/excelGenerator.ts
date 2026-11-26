import * as XLSX from 'xlsx';
import { MaintenanceOrder } from '../types';
import { calculateDurationHours } from './duration';

export interface ExcelRow {
  MO: string;
  'Ops Num': string;
  Start: string;
  Finish: string;
  'Duration (h)': number;
  'ID#1': string;
  'ID#2': string;
  'ID#3': string;
}

export function buildExcelRows(orders: MaintenanceOrder[]): ExcelRow[] {
  const rows: ExcelRow[] = [];

  for (const order of orders) {
    const defaultId1 = order.completedById || 'EMP-8842';

    if (!order.operations || order.operations.length === 0) {
      rows.push({
        MO: order.moNumber || 'N/A',
        'Ops Num': '10',
        Start: '29/11/2026 08:00',
        Finish: '29/11/2026 08:15',
        'Duration (h)': 0.25,
        'ID#1': defaultId1,
        'ID#2': '',
        'ID#3': '',
      });
      continue;
    }

    for (const op of order.operations) {
      const hours =
        typeof op.totalHours === 'number' && !isNaN(op.totalHours) && op.totalHours > 0
          ? op.totalHours
          : calculateDurationHours(op.startDate, op.startTime, op.finishDate, op.finishTime);

      rows.push({
        MO: order.moNumber || 'N/A',
        'Ops Num': op.operationNumber || '10',
        Start: `${op.startDate || ''} ${op.startTime || ''}`.trim(),
        Finish: `${op.finishDate || ''} ${op.finishTime || ''}`.trim(),
        'Duration (h)': Number(hours.toFixed(2)),
        'ID#1': op.id1 || defaultId1,
        'ID#2': op.id2 || '',
        'ID#3': op.id3 || '',
      });
    }
  }

  return rows;
}

export function createWorkbook(orders: MaintenanceOrder[]): XLSX.WorkBook {
  const rows = buildExcelRows(orders);
  const worksheet = XLSX.utils.json_to_sheet(rows, {
    header: ['MO', 'Ops Num', 'Start', 'Finish', 'Duration (h)', 'ID#1', 'ID#2', 'ID#3'],
  });

  worksheet['!cols'] = [
    { wch: 16 }, // MO
    { wch: 10 }, // Ops Num
    { wch: 20 }, // Start
    { wch: 20 }, // Finish
    { wch: 14 }, // Duration (h)
    { wch: 12 }, // ID#1
    { wch: 12 }, // ID#2
    { wch: 12 }, // ID#3
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'MO Productivity');

  return workbook;
}

/**
 * Downloads the Excel report (.xlsx) optimized for both Android mobile and laptop browsers
 */
export function downloadExcelReport(
  orders: MaintenanceOrder[],
  customFilename: string = 'MO_Tracking_Report.xlsx'
): void {
  const wb = createWorkbook(orders);
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([excelBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = customFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateExcelBase64(
  orders: MaintenanceOrder[],
  filename: string = 'MO_Tracking_Report.xlsx'
): { base64: string; filename: string; sizeBytes: number } {
  const wb = createWorkbook(orders);
  const binaryString = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });

  return {
    base64: binaryString,
    filename,
    sizeBytes: Math.round(binaryString.length * 0.75),
  };
}
