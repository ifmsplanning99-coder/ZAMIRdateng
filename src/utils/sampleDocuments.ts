/**
 * Realistic Sample AMMAN PM Inspection Sheet Generator
 * Renders high-resolution Maintenance Order paper documents with printed headers
 * and handwritten blue pen annotations.
 */

export interface SampleDocumentPreset {
  id: string;
  title: string;
  moNumber: string;
  equipment: string;
  taskList: string;
  workCenter: string;
  completedByName: string;
  completedById: string;
  description: string;
  previewUrl?: string;
  operationsCount: number;
}

export const SAMPLE_PRESETS: SampleDocumentPreset[] = [
  {
    id: 'sample-amman-1',
    title: 'AMMAN PM Sheet #1 - SAG Mill Discharge Pump',
    moNumber: '210000793730',
    equipment: 'SAG MILL 01 DISCHARGE PUMP',
    taskList: '250H PM MECHANICAL INSPECTION',
    workCenter: 'MECH-01',
    completedByName: 'Tariq Al-Husseini',
    completedById: 'EMP-8842',
    description: '4 operations, blue handwritten times, pump maintenance inspection protocol.',
    operationsCount: 4,
  },
  {
    id: 'sample-amman-2',
    title: 'AMMAN PM Sheet #2 - Heavy Excavator CAT 349D',
    moNumber: '210000854120',
    equipment: 'HEAVY EXCAVATOR CAT 349D',
    taskList: '500H HYDRAULIC & TRACK PM',
    workCenter: 'HEAVY-02',
    completedByName: 'John K. Mwangi',
    completedById: 'EMP-6114',
    description: '3 operations, hydraulic tests, blue handwritten entries with durations.',
    operationsCount: 3,
  },
  {
    id: 'sample-amman-3',
    title: 'AMMAN PM Sheet #3 - Overland Conveyor CV-102',
    moNumber: '210000912033',
    equipment: 'OVERLAND CONVEYOR CV-102',
    taskList: 'WEEKLY LUBRICATION & DRIVE PM',
    workCenter: 'PLANT-MAINT',
    completedByName: 'Ahmad Al-Mansoor',
    completedById: '108422',
    description: '3 operations, drive & bearing overhaul, badge ID 108422 in blue ink.',
    operationsCount: 3,
  },
];

/**
 * Draws a realistic AMMAN PM inspection sheet on an HTML5 canvas and exports as JPEG Data URL
 */
export function generateSampleDocumentImage(presetId: string = 'sample-amman-1'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754; // A4 ratio ~ 1:1.414 at 150 DPI
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background: Realistic textured off-white paper
  ctx.fillStyle = '#fbfbfa';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper grain / vignette
  const grad = ctx.createRadialGradient(620, 877, 300, 620, 877, 1000);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.04)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Background Watermark (Ignore Watermark rule verification!)
  ctx.save();
  ctx.translate(620, 877);
  ctx.rotate(-0.45);
  ctx.font = 'bold 78px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(200, 210, 225, 0.12)';
  ctx.textAlign = 'center';
  ctx.fillText('AMMAN PM INSPECTION COPY', 0, 0);
  ctx.fillText('PLANT ASSET MANAGEMENT', 0, 90);
  ctx.restore();

  // Margins
  const mLeft = 70;
  const mTop = 70;
  const mRight = canvas.width - 70;

  // Header Box
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(mLeft, mTop, mRight - mLeft, 140);

  // Company logo / Header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('AMMAN INDUSTRIAL PLANT & MINING SERVICES', mLeft + 25, mTop + 45);

  ctx.font = 'bold 18px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('MAINTENANCE ORDER EXECUTION & INSPECTION SHEET', mLeft + 25, mTop + 80);

  ctx.font = '14px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('Standard AMMAN PM Form: SOP-MNT-409 | Version 4.2', mLeft + 25, mTop + 115);

  // Header Data Table
  const preset = SAMPLE_PRESETS.find((p) => p.id === presetId) || SAMPLE_PRESETS[0];

  const headerGridTop = mTop + 165;
  ctx.strokeRect(mLeft, headerGridTop, mRight - mLeft, 175);

  // Grid lines
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Horizontal split
  ctx.moveTo(mLeft, headerGridTop + 85);
  ctx.lineTo(mRight, headerGridTop + 85);
  // Vertical split
  ctx.moveTo(mLeft + 550, headerGridTop);
  ctx.lineTo(mLeft + 550, headerGridTop + 175);
  ctx.stroke();

  // Field: MO Number
  ctx.font = 'bold 14px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('MAINTENANCE ORDER (MO) NUMBER:', mLeft + 20, headerGridTop + 32);

  ctx.font = 'bold 24px "Courier New", monospace';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(preset.moNumber, mLeft + 20, headerGridTop + 65);

  // Field: Equipment Description
  ctx.font = 'bold 14px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('EQUIPMENT DESCRIPTION / TAG:', mLeft + 570, headerGridTop + 32);

  ctx.font = 'bold 19px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(preset.equipment, mLeft + 570, headerGridTop + 65);

  // Field: Task List Name
  ctx.font = 'bold 14px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('TASK LIST PROTOCOL:', mLeft + 20, headerGridTop + 120);

  ctx.font = '17px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText(preset.taskList, mLeft + 20, headerGridTop + 150);

  // Field: Work Center
  ctx.font = 'bold 14px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('WORK CENTER:', mLeft + 570, headerGridTop + 120);

  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(preset.workCenter, mLeft + 570, headerGridTop + 152);

  // Operations Table
  const tableTop = headerGridTop + 215;
  const tableHeight = 650;
  ctx.lineWidth = 2;
  ctx.strokeRect(mLeft, tableTop, mRight - mLeft, tableHeight);

  const cols = [
    mLeft,
    mLeft + 105,
    mLeft + 500,
    mLeft + 630,
    mLeft + 745,
    mLeft + 875,
    mLeft + 990,
    mRight,
  ];

  // Header background
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(mLeft, tableTop, mRight - mLeft, 55);

  // Column header vertical lines
  ctx.beginPath();
  for (let i = 1; i < cols.length - 1; i++) {
    ctx.moveTo(cols[i], tableTop);
    ctx.lineTo(cols[i], tableTop + tableHeight);
  }
  ctx.stroke();

  // Header texts
  ctx.font = 'bold 13px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText('OP NO', cols[0] + 15, tableTop + 33);
  ctx.fillText('TASK DESCRIPTION', cols[1] + 15, tableTop + 33);
  ctx.fillText('START DATE', cols[2] + 10, tableTop + 33);
  ctx.fillText('START TIME', cols[3] + 10, tableTop + 33);
  ctx.fillText('FINISH DATE', cols[4] + 10, tableTop + 33);
  ctx.fillText('FINISH TIME', cols[5] + 10, tableTop + 33);
  ctx.fillText('TOT HRS', cols[6] + 15, tableTop + 33);

  const rowsData =
    preset.id === 'sample-amman-1'
      ? [
          {
            op: '0010',
            desc: 'Inspect drive belts, pulley tension & safety guard',
            sDate: '29/11/2026',
            sTime: '08:00',
            fDate: '29/11/2026',
            fTime: '08:15',
            hours: '0.25',
          },
          {
            op: '0020',
            desc: 'Drain & replace lube oil, change return filter',
            sDate: '29/11/2026',
            sTime: '08:15',
            fDate: '29/11/2026',
            fTime: '08:45',
            hours: '0.50',
          },
          {
            op: '0030',
            desc: 'Check impeller clearance & laser shaft alignment',
            sDate: '29/11/2026',
            sTime: '08:45',
            fDate: '29/11/2026',
            fTime: '10:15',
            hours: '1.50',
          },
          {
            op: '0040',
            desc: 'Dynamic vibration test, temperature log & run trial',
            sDate: '29/11/2026',
            sTime: '10:15',
            fDate: '29/11/2026',
            fTime: '11:00',
            hours: '0.75',
          },
        ]
      : preset.id === 'sample-amman-2'
      ? [
          {
            op: '0010',
            desc: 'Check hydraulic boom cylinders, seals & relief valves',
            sDate: '29/11/2026',
            sTime: '09:00',
            fDate: '29/11/2026',
            fTime: '10:30',
            hours: '1.50',
          },
          {
            op: '0020',
            desc: 'Pressure test main variable displacement hydraulic pump',
            sDate: '29/11/2026',
            sTime: '10:30',
            fDate: '29/11/2026',
            fTime: '11:30',
            hours: '1.00',
          },
          {
            op: '0030',
            desc: 'Grease swing bearing gear ring and undercarriage rollers',
            sDate: '29/11/2026',
            sTime: '11:30',
            fDate: '29/11/2026',
            fTime: '12:15',
            hours: '0.75',
          },
        ]
      : [
          {
            op: '0010',
            desc: 'Inspect tail pulley spherical bearings and skirt rubber',
            sDate: '29/11/2026',
            sTime: '13:00',
            fDate: '29/11/2026',
            fTime: '13:45',
            hours: '0.75',
          },
          {
            op: '0020',
            desc: 'Check bevel-helical gearbox oil level and magnetic plug',
            sDate: '29/11/2026',
            sTime: '13:45',
            fDate: '29/11/2026',
            fTime: '14:15',
            hours: '0.50',
          },
          {
            op: '0030',
            desc: 'Clean emergency pull-cord switches, test tilt sensors',
            sDate: '29/11/2026',
            sTime: '14:15',
            fDate: '29/11/2026',
            fTime: '14:45',
            hours: '0.50',
          },
        ];

  const rowHeight = 85;
  for (let r = 0; r < 7; r++) {
    const y = tableTop + 55 + r * rowHeight;
    ctx.beginPath();
    ctx.moveTo(mLeft, y);
    ctx.lineTo(mRight, y);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    const dataRow = rowsData[r];
    if (dataRow) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px "Courier New", monospace';
      ctx.fillText(dataRow.op, cols[0] + 25, y - 35);

      ctx.font = '14px "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(dataRow.desc, cols[1] + 15, y - 35);

      ctx.save();
      ctx.fillStyle = '#1e40af';
      ctx.font = 'italic 16px "Comic Sans MS", "Caveat", "Segoe Print", cursive, sans-serif';

      ctx.fillText(dataRow.sDate, cols[2] + 10, y - 34);
      ctx.fillText(dataRow.sTime, cols[3] + 20, y - 34);
      ctx.fillText(dataRow.fDate, cols[4] + 10, y - 34);
      ctx.fillText(dataRow.fTime, cols[5] + 20, y - 34);

      ctx.font = 'italic bold 17px "Comic Sans MS", "Caveat", "Segoe Print", cursive, sans-serif';
      ctx.fillText(dataRow.hours, cols[6] + 28, y - 34);

      ctx.restore();
    }
  }

  // Completed By / Sign-Off Box
  const signOffTop = tableTop + tableHeight + 40;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(mLeft, signOffTop, mRight - mLeft, 175);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(mLeft + 1, signOffTop + 1, mRight - mLeft - 2, 40);

  ctx.font = 'bold 15px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('COMPLETED BY & VERIFICATION SECTION', mLeft + 20, signOffTop + 27);

  ctx.font = 'bold 13px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('COMPLETED BY (NAME):', mLeft + 25, signOffTop + 75);

  ctx.save();
  ctx.font = 'italic 20px "Comic Sans MS", "Caveat", "Segoe Print", cursive, sans-serif';
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText(preset.completedByName, mLeft + 25, signOffTop + 115);
  ctx.restore();

  ctx.font = 'bold 13px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('EMPLOYEE ID / BADGE NO (CRITICAL):', mLeft + 420, signOffTop + 75);

  ctx.save();
  ctx.font = 'italic bold 22px "Comic Sans MS", "Caveat", "Segoe Print", cursive, sans-serif';
  ctx.fillStyle = '#1e40af';
  ctx.fillText(preset.completedById, mLeft + 420, signOffTop + 115);
  ctx.restore();

  ctx.font = 'bold 13px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('SIGNATURE (STROKES):', mLeft + 800, signOffTop + 75);

  ctx.save();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(mLeft + 810, signOffTop + 115);
  ctx.bezierCurveTo(mLeft + 840, signOffTop + 85, mLeft + 860, signOffTop + 140, mLeft + 890, signOffTop + 95);
  ctx.bezierCurveTo(mLeft + 920, signOffTop + 70, mLeft + 940, signOffTop + 130, mLeft + 980, signOffTop + 105);
  ctx.stroke();
  ctx.restore();

  ctx.font = '11px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText(
    'AMMAN PLANT ASSET INTEGRITY SYSTEM | OFFICIAL PM LOG SHEET | VERIFIED BY IFMS PLANNING',
    mLeft,
    canvas.height - 40
  );

  return canvas.toDataURL('image/jpeg', 0.94);
}
