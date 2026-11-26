import { MaintenanceOrder } from '../types';
import { buildExcelRows } from './excelGenerator';

/**
 * Exports orders to CSV format adhering to RFC-4180
 */
export function exportToCSV(orders: MaintenanceOrder[], filename: string = 'MO_Tracking_Report.csv'): void {
  const rows = buildExcelRows(orders);
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]) as (keyof typeof rows[0])[];
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h];
          if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        })
        .join(',')
    ),
  ];

  const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
