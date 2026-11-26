import React, { useState } from 'react';
import { Download, ExternalLink, Copy, Check, X, MonitorSmartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installError, setInstallError] = useState(false);

  // Hide completely when already running inside an installed standalone window/app
  if (isInstalled) {
    return null;
  }

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleInstallClick = async () => {
    if (isInstallable) {
      try {
        const accepted = await install();
        if (!accepted) {
          setInstallError(false);
        }
      } catch {
        setInstallError(true);
        setShowGuideModal(true);
      }
    } else {
      setShowGuideModal(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors shrink-0 ${
          isInstallable
            ? 'bg-[#FF5E1F] hover:bg-[#E85218] text-white'
            : 'bg-white text-[#0194F3] hover:bg-sky-50'
        }`}
        title={isInstallable ? 'Install aplikasi ke perangkat Anda' : 'Buka & Install Web App'}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#0194F3] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <MonitorSmartphone className="w-5 h-5" />
                <div>
                  <h2 className="text-base font-bold leading-tight">Install Aplikasi Web (PWA)</h2>
                  <p className="text-xs text-sky-100">Bisa dijalankan di Laptop/PC &amp; HP Android</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-white/15 flex items-center justify-center"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-slate-800 max-h-[80vh] overflow-y-auto">
              {installError && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-xs">
                  Browser belum memunculkan dialog install otomatis. Ikuti langkah di bawah untuk menginstal secara manual.
                </div>
              )}

              {isInIframe && appUrl && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-[#FF5E1F]">Buka di Tab Browser Penuh untuk Install</h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Anda sedang membuka aplikasi di dalam jendela preview. Browser mewajibkan aplikasi dibuka di tab penuh agar tombol <strong>Install App</strong> bisa langsung menginstal aplikasi.
                  </p>
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FF5E1F] hover:bg-[#E85218] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Buka Versi Web di Tab Baru</span>
                  </a>
                </div>
              )}

              {isIOS ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">Install di iPhone / iPad (Safari)</h3>
                  <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Buka aplikasi ini langsung di browser <strong>Safari</strong>.</li>
                    <li>Ketuk ikon <strong>Share</strong> (kotak dengan panah ke atas).</li>
                    <li>Pilih <strong>Add to Home Screen</strong> lalu ketuk <strong>Add</strong>.</li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#0194F3]">Cara Install di Laptop / PC (Chrome &amp; Edge)</h3>
                    <ol className="text-xs text-slate-700 space-y-1.5 list-decimal list-inside leading-relaxed">
                      <li>Buka aplikasi di tab browser penuh (Chrome atau Edge).</li>
                      <li>Klik tombol <strong>Install App</strong> di atas, atau klik ikon <strong>Install (⊕)</strong> di ujung kanan address bar.</li>
                      <li>Aplikasi akan terpasang dan bisa dijalankan seperti aplikasi desktop tersendiri.</li>
                    </ol>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Cara Install di HP Android (Chrome)</h3>
                    <ol className="text-xs text-slate-700 space-y-1.5 list-decimal list-inside leading-relaxed">
                      <li>Buka URL aplikasi di <strong>Google Chrome Android</strong>.</li>
                      <li>Ketuk <strong>Install App</strong> atau menu titik tiga (⋮) → <strong>Install app / Tambahkan ke layar utama</strong>.</li>
                    </ol>
                  </div>
                </>
              )}

              {appUrl && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    readOnly
                    value={appUrl}
                    className="flex-1 min-h-[40px] bg-slate-50 border border-slate-300 rounded-lg px-2.5 text-xs font-mono text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="min-h-[40px] px-3 rounded-lg bg-[#0194F3] hover:bg-[#007CE8] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Tersalin' : 'Salin URL'}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
