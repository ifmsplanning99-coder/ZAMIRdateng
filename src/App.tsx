import React, { useState, useEffect } from 'react';
import { SimpleScanFlow } from './components/SimpleScanFlow';
import { EmailModal } from './components/EmailModal';
import { MaintenanceOrder } from './types';
import { ScanLine, Smartphone, Monitor } from 'lucide-react';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [orders, setOrders] = useState<MaintenanceOrder[]>(() => {
    try {
      const saved = localStorage.getItem('amman_mo_orders_v5');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to load saved orders:', e);
    }
    return [];
  });

  const [isEmailModalOpen, setIsEmailModalOpen] = useState<boolean>(false);
  const [emailOrdersList, setEmailOrdersList] = useState<MaintenanceOrder[]>(orders);
  const [isMobileView, setIsMobileView] = useState<boolean>(false);

  useEffect(() => {
    try {
      const lightweightOrders = orders.map(({ documentImageUrl: _d, enhancedImageUrl: _e, ...rest }) => rest);
      localStorage.setItem('amman_mo_orders_v5', JSON.stringify(lightweightOrders));
    } catch (e) {
      console.warn('Failed to save orders:', e);
    }
  }, [orders]);

  const handleAddOrder = (newOrder: MaintenanceOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
  };

  const handleUpdateOrder = (updatedOrder: MaintenanceOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
  };

  const handleDeleteOrder = (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const handleResetAll = () => {
    setOrders([]);
    try {
      localStorage.removeItem('amman_mo_orders_v5');
      localStorage.setItem('amman_mo_orders_v5', JSON.stringify([]));
    } catch (e) {
      console.warn('Failed to clear storage:', e);
    }
  };

  const handleOpenEmail = (targetOrders: MaintenanceOrder[]) => {
    setEmailOrdersList(targetOrders.length > 0 ? targetOrders : orders);
    setIsEmailModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col font-sans">
      {/* Compact Traveloka-Blue App Header */}
      <header className="bg-[#0194F3] text-white sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ScanLine className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                MO Scanner
              </h1>
              <p className="text-[11px] text-sky-100 hidden sm:block truncate">
                AMMAN Maintenance Order OCR &amp; Excel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            {/* View Mode Toggle (Desktop vs Android Phone Simulator) */}
            <div className="hidden md:flex items-center gap-1 bg-black/15 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setIsMobileView(false)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  !isMobileView ? 'bg-white text-[#0194F3] shadow-sm' : 'text-white/90 hover:bg-white/10'
                }`}
                title="Tampilan Desktop"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setIsMobileView(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  isMobileView ? 'bg-white text-[#0194F3] shadow-sm' : 'text-white/90 hover:bg-white/10'
                }`}
                title="Simulasi Tampilan HP Android"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android View</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 flex flex-col items-center w-full px-3 py-4 sm:px-6 sm:py-6">
        <div
          className={`w-full transition-all duration-200 ${
            isMobileView
              ? 'max-w-[412px] bg-[#F4F6F9] border-[6px] border-slate-800 rounded-[36px] shadow-2xl h-[780px] max-h-[84vh] overflow-y-auto flex flex-col relative'
              : 'max-w-6xl mx-auto flex-1'
          }`}
        >
          {isMobileView && (
            <div className="sticky top-0 z-30 bg-[#0194F3] text-white px-5 py-2.5 flex items-center justify-between shrink-0">
              <span className="text-xs font-bold tracking-tight">MO Scanner Android</span>
              <div className="w-16 h-1.5 bg-white/30 rounded-full" />
              <span className="text-[11px] font-mono text-sky-100">PWA</span>
            </div>
          )}

          <div className={isMobileView ? 'p-3 flex-1 flex flex-col' : 'flex-1'}>
            <SimpleScanFlow
              orders={orders}
              isMobileView={isMobileView}
              onAddOrder={handleAddOrder}
              onUpdateOrder={handleUpdateOrder}
              onDeleteOrder={handleDeleteOrder}
              onResetAll={handleResetAll}
              onOpenEmailModal={handleOpenEmail}
            />
          </div>
        </div>
      </main>

      {/* Email Modal */}
      <EmailModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        orders={emailOrdersList}
        currentOrder={emailOrdersList[0] || null}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Clean Footer on Desktop */}
      {!isMobileView && (
        <footer className="hidden md:block bg-white border-t border-slate-200 py-3.5 text-center text-xs text-slate-500">
          <p>MO Scanner &amp; Productivity Tracking System · Android PWA Ready</p>
        </footer>
      )}
    </div>
  );
}
