import React from 'react';
import { FileText, Sparkles, Camera, ArrowRight } from 'lucide-react';
import { MaintenanceOrder } from '../types';

interface DashboardProps {
  orders: MaintenanceOrder[];
  currentOrder: MaintenanceOrder | null;
  onOpenScanner: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ orders, currentOrder, onOpenScanner }) => {
  return (
    <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
      <div className="space-y-2 text-center md:text-left">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-mono">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Active Maintenance Order Process</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          {currentOrder ? `MO Number: ${currentOrder.moNumber}` : 'No MO Document Loaded'}
        </h2>
        <p className="text-sm text-slate-300">
          {currentOrder
            ? `${currentOrder.equipmentDescription} (${currentOrder.taskListName})`
            : 'Scan a new Maintenance Order paper document to extract operations and calculate productivity.'}
        </p>
      </div>

      <div className="flex items-center space-x-4 shrink-0">
        <button
          onClick={onOpenScanner}
          className="flex items-center space-x-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition transform hover:scale-105"
        >
          <Camera className="w-5 h-5" />
          <span>Scan New MO</span>
        </button>
      </div>
    </div>
  );
};
