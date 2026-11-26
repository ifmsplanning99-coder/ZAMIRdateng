import React, { useState, useMemo } from 'react';
import { Search, Filter, FileSpreadsheet, Trash2, Eye, Users, Wrench, BarChart3 } from 'lucide-react';
import { MaintenanceOrder, FilterState } from '../types';
import { downloadExcelReport } from '../utils/excelGenerator';
import { exportToCSV } from '../utils/exportUtils';

interface AnalyticsViewProps {
  orders: MaintenanceOrder[];
  onSelectOrder: (order: MaintenanceOrder) => void;
  onDeleteOrder: (orderId: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ orders, onSelectOrder, onDeleteOrder }) => {
  const [filters, setFilters] = useState<FilterState>({
    moNumber: '',
    employeeId: '',
    equipment: '',
    startDate: '',
    endDate: '',
  });

  const [sortBy, setSortBy] = useState<'date' | 'hours' | 'mo'>('date');

  // Filter and sort orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchMo = order.moNumber.toLowerCase().includes(filters.moNumber.toLowerCase());
      const matchEmp = order.completedById.toLowerCase().includes(filters.employeeId.toLowerCase()) ||
        order.completedByName.toLowerCase().includes(filters.employeeId.toLowerCase());
      const matchEquip = order.equipmentDescription.toLowerCase().includes(filters.equipment.toLowerCase());
      return matchMo && matchEmp && matchEquip;
    }).sort((a, b) => {
      if (sortBy === 'mo') {
        return a.moNumber.localeCompare(b.moNumber);
      }
      if (sortBy === 'hours') {
        const hoursA = (a.operations || []).reduce((acc, op) => acc + (op.totalHours || 0), 0);
        const hoursB = (b.operations || []).reduce((acc, op) => acc + (op.totalHours || 0), 0);
        return hoursB - hoursA;
      }
      return new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime();
    });
  }, [orders, filters, sortBy]);

  // Employee productivity aggregation
  const employeeStats = useMemo(() => {
    const stats: Record<string, { name: string; totalHours: number; moCount: number; operationsCount: number }> = {};
    orders.forEach((order) => {
      const empId = order.completedById || 'UNKNOWN';
      const name = order.completedByName || empId;
      if (!stats[empId]) {
        stats[empId] = { name, totalHours: 0, moCount: 0, operationsCount: 0 };
      }
      stats[empId].moCount += 1;
      (order.operations || []).forEach((op) => {
        stats[empId].totalHours += op.totalHours || 0;
        stats[empId].operationsCount += 1;
      });
    });
    return Object.entries(stats).map(([id, data]) => ({ id, ...data })).sort((a, b) => b.totalHours - a.totalHours);
  }, [orders]);

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">MO Archive & Productivity Filters</h3>
              <p className="text-xs text-slate-400">Search and filter maintenance records by MO number, Employee ID, or Equipment</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => downloadExcelReport(filteredOrders, 'AMMAN_MO_Filtered_Report.xlsx')}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold shadow transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={() => exportToCSV(filteredOrders, 'AMMAN_MO_Data.csv')}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold transition"
            >
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Filter by MO Number..."
              value={filters.moNumber}
              onChange={(e) => setFilters({ ...filters, moNumber: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="relative">
            <Users className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Filter by Employee ID or Name..."
              value={filters.employeeId}
              onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="relative">
            <Wrench className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Filter by Equipment Tag..."
              value={filters.equipment}
              onChange={(e) => setFilters({ ...filters, equipment: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400 shrink-0">Sort:</span>
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            >
              <option value="date">Latest Scanned</option>
              <option value="hours">Highest Labor Hours</option>
              <option value="mo">MO Number (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Records Table & Technician Productivity Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders Archive Table (2 Cols) */}
        <div className="lg:col-span-2 bg-slate-800/80 border border-slate-700 rounded-2xl shadow-xl overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-700 flex items-center justify-between">
            <h4 className="font-bold text-white text-sm">
              Maintenance Orders Archive ({filteredOrders.length})
            </h4>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-slate-400 text-[11px] uppercase tracking-wider font-mono border-b border-slate-700">
                  <th className="py-3 px-4">MO Number</th>
                  <th className="py-3 px-4">Equipment</th>
                  <th className="py-3 px-4">Operations</th>
                  <th className="py-3 px-4">Total Hours</th>
                  <th className="py-3 px-4">Completed By ID</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60 text-xs text-slate-200">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No maintenance orders found matching filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const totalHrs = (order.operations || []).reduce((acc, op) => acc + (op.totalHours || 0), 0);
                    return (
                      <tr key={order.id} className="hover:bg-slate-700/30 transition">
                        <td className="py-3 px-4 font-mono font-bold text-blue-400">{order.moNumber}</td>
                        <td className="py-3 px-4 font-medium text-white max-w-[200px] truncate" title={order.equipmentDescription}>
                          {order.equipmentDescription}
                        </td>
                        <td className="py-3 px-4 font-mono">{order.operations?.length || 0} ops</td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-400">{totalHrs.toFixed(2)} h</td>
                        <td className="py-3 px-4 font-mono text-cyan-400">{order.completedById}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center space-x-1.5">
                            <button
                              onClick={() => onSelectOrder(order)}
                              className="w-7 h-7 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 flex items-center justify-center transition"
                              title="View & Edit"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onDeleteOrder(order.id)}
                              className="w-7 h-7 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 flex items-center justify-center transition"
                              title="Delete Record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Technician Productivity Leaderboard (1 Col) */}
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl shadow-xl p-5 flex flex-col space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-700 pb-3">
            <Users className="w-5 h-5 text-cyan-400" />
            <h4 className="font-bold text-white text-sm">Technician Labor & Productivity</h4>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto">
            {employeeStats.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No technician data recorded yet.</p>
            ) : (
              employeeStats.map((emp, idx) => (
                <div key={emp.id} className="p-3.5 rounded-xl bg-slate-900 border border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="w-5 h-5 rounded-full bg-blue-600/20 text-blue-400 font-mono text-xs flex items-center justify-center font-bold">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-white text-xs">{emp.name}</span>
                    </div>
                    <span className="font-mono text-xs text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-800/50">
                      ID: {emp.id}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-300 font-mono pt-1 border-t border-slate-800">
                    <span>MOs: <strong className="text-white">{emp.moCount}</strong></span>
                    <span>Ops: <strong className="text-white">{emp.operationsCount}</strong></span>
                    <span>Total: <strong className="text-emerald-400">{emp.totalHours.toFixed(2)} hrs</strong></span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
