import React, { useState } from 'react';
import { FileSpreadsheet, Download, Mail, Plus, Trash2, CheckCircle2, Save, Sparkles } from 'lucide-react';
import { MaintenanceOrder, MaintenanceOperation } from '../types';
import { calculateDurationHours, formatDecimalHours } from '../utils/duration';
import { downloadExcelReport } from '../utils/excelGenerator';
import { exportToCSV } from '../utils/exportUtils';
import confetti from 'canvas-confetti';

interface TableEditorProps {
  order: MaintenanceOrder;
  onUpdateOrder: (updatedOrder: MaintenanceOrder) => void;
  onOpenEmailModal: () => void;
  onBackToArchive: () => void;
}

export const TableEditor: React.FC<TableEditorProps> = ({
  order,
  onUpdateOrder,
  onOpenEmailModal,
  onBackToArchive,
}) => {
  const [editedOrder, setEditedOrder] = useState<MaintenanceOrder>(order);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const handleHeaderChange = (field: keyof MaintenanceOrder, value: string) => {
    setEditedOrder((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleOperationChange = (opId: string, field: keyof MaintenanceOperation, value: any) => {
    setEditedOrder((prev) => {
      const updatedOps = prev.operations.map((op) => {
        if (op.id === opId) {
          const updatedOp = { ...op, [field]: value };
          if (
            field === 'startTime' ||
            field === 'finishTime' ||
            field === 'startDate' ||
            field === 'finishDate'
          ) {
            updatedOp.totalHours = calculateDurationHours(
              updatedOp.startDate,
              updatedOp.startTime,
              updatedOp.finishDate,
              updatedOp.finishTime
            );
          }
          return updatedOp;
        }
        return op;
      });
      return { ...prev, operations: updatedOps };
    });
  };

  const handleAddOperation = () => {
    const newOpNumber = `00${(editedOrder.operations.length + 1) * 10}`;
    const newOp: MaintenanceOperation = {
      id: `op-${Date.now()}`,
      operationNumber: newOpNumber,
      description: 'New maintenance task operation',
      startDate: '29/11/2026',
      startTime: '08:00',
      finishDate: '29/11/2026',
      finishTime: '08:15',
      totalHours: 0.25,
    };
    setEditedOrder((prev) => ({
      ...prev,
      operations: [...prev.operations, newOp],
    }));
  };

  const handleDeleteOperation = (opId: string) => {
    setEditedOrder((prev) => ({
      ...prev,
      operations: prev.operations.filter((op) => op.id !== opId),
    }));
  };

  const handleSave = () => {
    onUpdateOrder(editedOrder);
    setSaveSuccess(true);
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
    });
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleDownloadExcel = () => {
    downloadExcelReport([editedOrder], `MO_${editedOrder.moNumber}_Productivity_Report.xlsx`);
  };

  const handleDownloadCSV = () => {
    exportToCSV([editedOrder], `MO_${editedOrder.moNumber}_Data.csv`);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-800/80 backdrop-blur p-4 rounded-2xl border border-slate-700 shadow-lg">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBackToArchive}
            className="px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold transition"
          >
            ← Back to Archive
          </button>
          <div>
            <h2 className="text-lg font-bold text-white flex items-center space-x-2">
              <span>Maintenance Order: {editedOrder.moNumber}</span>
              <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 font-mono">
                Editable Grid
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Scanned: {new Date(editedOrder.scannedAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center space-x-1 bg-emerald-950/60 px-3 py-1.5 rounded-xl border border-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              <span>Saved successfully!</span>
            </span>
          )}

          <button
            onClick={handleSave}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold transition shadow"
          >
            <Save className="w-4 h-4 text-emerald-400" />
            <span>Save Changes</span>
          </button>

          <button
            onClick={handleDownloadExcel}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition shadow"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Generate Excel (.xlsx)</span>
          </button>

          <button
            onClick={handleDownloadCSV}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold transition"
          >
            <span>CSV</span>
          </button>

          <button
            onClick={onOpenEmailModal}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-bold transition shadow"
          >
            <Mail className="w-4 h-4" />
            <span>Send Email</span>
          </button>
        </div>
      </div>

      {/* Header Info Grid */}
      <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-6 shadow-lg">
        <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-blue-400" />
          <span>Extracted Header & Sign-Off Data (Editable)</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">MO Number</label>
            <input
              type="text"
              value={editedOrder.moNumber}
              onChange={(e) => handleHeaderChange('moNumber', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Equipment Description</label>
            <input
              type="text"
              value={editedOrder.equipmentDescription}
              onChange={(e) => handleHeaderChange('equipmentDescription', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Task List Name</label>
            <input
              type="text"
              value={editedOrder.taskListName}
              onChange={(e) => handleHeaderChange('taskListName', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Work Center</label>
            <input
              type="text"
              value={editedOrder.workCenter}
              onChange={(e) => handleHeaderChange('workCenter', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Completed By Name</label>
            <input
              type="text"
              value={editedOrder.completedByName}
              onChange={(e) => handleHeaderChange('completedByName', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Completed By Employee ID (Critical)</label>
            <input
              type="text"
              value={editedOrder.completedById}
              onChange={(e) => handleHeaderChange('completedById', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-blue-400 font-mono font-bold focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Operations Table Grid */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-5 border-b border-slate-700 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-white text-base">Operation Rows & Duration Calculations</h3>
            <p className="text-xs text-slate-400">
              Durations are calculated automatically from Start/Finish DateTime formula.
            </p>
          </div>
          <button
            onClick={handleAddOperation}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Operation Row</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-slate-400 text-xs uppercase tracking-wider font-mono border-b border-slate-700">
                <th className="py-3.5 px-4">Op No</th>
                <th className="py-3.5 px-4">Description</th>
                <th className="py-3.5 px-4">Start Date</th>
                <th className="py-3.5 px-4">Start Time</th>
                <th className="py-3.5 px-4">Finish Date</th>
                <th className="py-3.5 px-4">Finish Time</th>
                <th className="py-3.5 px-4">Duration (h)</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60 text-sm text-slate-200">
              {editedOrder.operations.map((op) => (
                <tr key={op.id} className="hover:bg-slate-700/30 transition">
                  <td className="py-3 px-4 font-mono font-bold w-24">
                    <input
                      type="text"
                      value={op.operationNumber}
                      onChange={(e) => handleOperationChange(op.id, 'operationNumber', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-white"
                    />
                  </td>
                  <td className="py-3 px-4 min-w-[240px]">
                    <input
                      type="text"
                      value={op.description}
                      onChange={(e) => handleOperationChange(op.id, 'description', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                    />
                  </td>
                  <td className="py-3 px-4 w-32">
                    <input
                      type="text"
                      value={op.startDate}
                      onChange={(e) => handleOperationChange(op.id, 'startDate', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-300"
                    />
                  </td>
                  <td className="py-3 px-4 w-24">
                    <input
                      type="text"
                      value={op.startTime}
                      onChange={(e) => handleOperationChange(op.id, 'startTime', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-blue-400 font-bold"
                    />
                  </td>
                  <td className="py-3 px-4 w-32">
                    <input
                      type="text"
                      value={op.finishDate}
                      onChange={(e) => handleOperationChange(op.id, 'finishDate', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-slate-300"
                    />
                  </td>
                  <td className="py-3 px-4 w-24">
                    <input
                      type="text"
                      value={op.finishTime}
                      onChange={(e) => handleOperationChange(op.id, 'finishTime', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-blue-400 font-bold"
                    />
                  </td>
                  <td className="py-3 px-4 w-28">
                    <div className="flex items-center space-x-1">
                      <input
                        type="number"
                        step="0.05"
                        value={op.totalHours}
                        onChange={(e) => handleOperationChange(op.id, 'totalHours', parseFloat(e.target.value) || 0)}
                        className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-emerald-400"
                      />
                      <span className="text-[10px] text-slate-400">h</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center w-16">
                    <button
                      onClick={() => handleDeleteOperation(op.id)}
                      className="w-8 h-8 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 flex items-center justify-center transition mx-auto"
                      title="Delete Operation"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer Summary */}
        <div className="bg-slate-900 p-4 border-t border-slate-700 flex flex-wrap items-center justify-between text-xs text-slate-300">
          <div>
            Total Operations: <strong className="text-white font-mono">{editedOrder.operations.length}</strong>
          </div>
          <div>
            Total Labor Hours: <strong className="text-emerald-400 font-mono text-sm">
              {editedOrder.operations.reduce((acc, op) => acc + (op.totalHours || 0), 0).toFixed(2)} hrs
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
};
