export interface MaintenanceOperation {
  id: string;
  operationNumber: string;
  description: string;
  startDate: string;
  startTime: string;
  finishDate: string;
  finishTime: string;
  totalHours: number;
  id1?: string;
  id2?: string;
  id3?: string;
}

export interface MaintenanceOrder {
  id: string;
  moNumber: string;
  equipmentDescription: string;
  taskListName: string;
  workCenter: string;
  completedByName: string;
  completedById: string;
  scannedAt: string;
  operations: MaintenanceOperation[];
  documentImageUrl?: string;
  enhancedImageUrl?: string;
  documentQualityNotes?: string;
}

export interface FilterState {
  moNumber: string;
  employeeId: string;
  equipment: string;
  startDate: string;
  endDate: string;
}

export interface EmailSettings {
  recipients: string[];
  autoSendOnScan: boolean;
}
