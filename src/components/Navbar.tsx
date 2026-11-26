import React from 'react';
import { Camera, FileSpreadsheet, BarChart3, Database, Sparkles, Mail, FileText } from 'lucide-react';

interface NavbarProps {
  activeTab: 'scanner' | 'records' | 'analytics';
  setActiveTab: (tab: 'scanner' | 'records' | 'analytics') => void;
  onOpenScanner: () => void;
  onOpenEmailModal: () => void;
  totalOrders: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenScanner,
  onOpenEmailModal,
  totalOrders,
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/20 ring-1 ring-white/20">
            <Sparkles className="w-6 h-6 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                MO Scanner & Productivity System
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 font-mono border border-blue-500/20">
                AMMAN PM v4.2
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              Gemini Vision AI Document OCR & Automated Productivity Analytics
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center space-x-1 bg-slate-950/60 p-1.5 rounded-xl border border-slate-800/80">
          <button
            onClick={() => setActiveTab('scanner')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'scanner'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Scan & Editor</span>
          </button>
          <button
            onClick={() => setActiveTab('records')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'records'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>MO Archive ({totalOrders})</span>
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'analytics'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Productivity Analytics</span>
          </button>
        </nav>

        {/* Action Buttons */}
        <div className="flex items-center space-x-3">
          <button
            onClick={onOpenEmailModal}
            className="hidden sm:flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition border border-slate-700"
            title="Send Email Report"
          >
            <Mail className="w-4 h-4 text-cyan-400" />
            <span>Send Report</span>
          </button>

          <button
            onClick={onOpenScanner}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 transition transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <Camera className="w-4 h-4" />
            <span>Scan New MO</span>
          </button>
        </div>
      </div>

      {/* Mobile Nav Bar */}
      <div className="md:hidden flex items-center justify-around bg-slate-950 border-t border-slate-800 py-2.5 px-4">
        <button
          onClick={() => setActiveTab('scanner')}
          className={`flex flex-col items-center space-y-1 text-xs font-medium ${
            activeTab === 'scanner' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Camera className="w-5 h-5" />
          <span>Scanner</span>
        </button>
        <button
          onClick={() => setActiveTab('records')}
          className={`flex flex-col items-center space-y-1 text-xs font-medium ${
            activeTab === 'records' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Database className="w-5 h-5" />
          <span>Archive</span>
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex flex-col items-center space-y-1 text-xs font-medium ${
            activeTab === 'analytics' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          <span>Analytics</span>
        </button>
        <button
          onClick={onOpenEmailModal}
          className="flex flex-col items-center space-y-1 text-xs font-medium text-slate-400"
        >
          <Mail className="w-5 h-5 text-cyan-400" />
          <span>Email</span>
        </button>
      </div>
    </header>
  );
};
