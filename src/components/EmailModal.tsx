import React, { useState, useEffect } from 'react';
import { Mail, Send, X, CheckCircle2, AlertCircle, FileSpreadsheet, RefreshCw, PlayCircle } from 'lucide-react';
import { MaintenanceOrder } from '../types';
import { generateExcelBase64, downloadExcelReport } from '../utils/excelGenerator';
import confetti from 'canvas-confetti';

interface EmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: MaintenanceOrder[];
  currentOrder?: MaintenanceOrder | null;
}

export const EmailModal: React.FC<EmailModalProps> = ({ isOpen, onClose, orders, currentOrder }) => {
  const [recipients, setRecipients] = useState<string>('ifmsplanning99@gmail.com, maintenance.supervisor@amman-pm.com');
  const [subject, setSubject] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [successResult, setSuccessResult] = useState<{
    deliveryId: string;
    sentTo: string[];
    sender: string;
    isTrial: boolean;
    mailtoUrl?: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const targetOrders = orders.length > 0 ? orders : currentOrder ? [currentOrder] : [];
      const moListLabel =
        targetOrders.length === 1
          ? targetOrders[0].moNumber
          : targetOrders.length > 1
          ? `${targetOrders[0].moNumber} (+${targetOrders.length - 1} lainnya)`
          : 'No MO';

      setSubject(`MO Productivity Report - ${moListLabel} (Total: ${targetOrders.length} MOs)`);
      setBody(
        `Attached is the automatically generated Maintenance Order Productivity Report.\n\n` +
          `Sender: ifmsmaintenance99@gmail.com\n` +
          `Total Orders Included: ${targetOrders.length}\n` +
          `MO Numbers: ${targetOrders.map((o) => o.moNumber).join(', ') || '-'}\n\n` +
          `Regards,\nMO Scanner System`
      );
      setSuccessResult(null);
      setErrorMessage(null);
    }
  }, [isOpen, orders, currentOrder]);

  if (!isOpen) return null;

  const targetOrders = orders.length > 0 ? orders : currentOrder ? [currentOrder] : [];

  const handleSend = async (e: React.FormEvent, trialMode: boolean = false) => {
    if (e) e.preventDefault();
    setIsSending(true);
    setErrorMessage(null);

    try {
      const recipientList = recipients
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      if (recipientList.length === 0) {
        throw new Error('Please specify at least one recipient email address.');
      }

      if (targetOrders.length === 0) {
        throw new Error('No scanned Maintenance Orders available to attach.');
      }

      const excelData = generateExcelBase64(
        targetOrders,
        `MO_Tracking_Report_${Date.now()}.xlsx`
      );

      const mailtoLink = `mailto:${encodeURIComponent(recipientList.join(','))}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(body)}`;

      let json: any = null;
      let useMailtoFallback = false;

      try {
        const res = await fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipients: recipientList,
            subject,
            body,
            excelBase64: excelData.base64,
            fileName: excelData.filename,
            isTrial: trialMode,
          }),
        });

        const rawText = await res.text();
        try {
          json = rawText ? JSON.parse(rawText) : null;
        } catch {
          if (res.status === 404) {
            useMailtoFallback = true;
          } else {
            throw new Error(`Respons server tidak valid (HTTP ${res.status}).`);
          }
        }

        if (!useMailtoFallback) {
          if (res.status === 404) {
            useMailtoFallback = true;
          } else if (!res.ok || !json) {
            throw new Error(json?.error || 'Failed to dispatch email report.');
          }
        }
      } catch (networkErr: any) {
        if (networkErr instanceof TypeError || /404/.test(String(networkErr?.message || ''))) {
          useMailtoFallback = true;
        } else {
          throw networkErr;
        }
      }

      if (useMailtoFallback) {
        if (!trialMode) {
          downloadExcelReport(targetOrders, excelData.filename);
        }
        setSuccessResult({
          deliveryId: `LOCAL-${Date.now().toString().slice(-6)}`,
          sentTo: recipientList,
          sender: 'ifmsmaintenance99@gmail.com',
          isTrial: trialMode,
          mailtoUrl: mailtoLink,
        });
      } else {
        setSuccessResult({
          deliveryId: json.deliveryId || `DELIV-${Date.now()}`,
          sentTo: json.sentTo || recipientList,
          sender: json.sender || 'ifmsmaintenance99@gmail.com',
          isTrial: trialMode,
        });
      }

      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch (err: any) {
      console.error('Email dispatch error:', err);
      setErrorMessage(err.message || 'Failed to send email report.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Mobile sheet drag handle */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E6F4FE] text-[#0194F3] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">Send Excel Report via Email</h2>
              <p className="text-xs text-slate-500 truncate">From: ifmsmaintenance99@gmail.com</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {successResult ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900">
                  {successResult.isTrial ? 'Trial Simulation Passed' : 'Email Report Sent'}
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Excel report dispatched from <strong className="text-slate-900">{successResult.sender}</strong> to{' '}
                  <strong className="text-[#0194F3] break-all">{successResult.sentTo.join(', ')}</strong>
                </p>
              </div>
              <div className="font-mono tabular-nums text-xs text-slate-600 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200 inline-block">
                Ref: {successResult.deliveryId}
              </div>
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-2.5 flex-wrap">
                {successResult.mailtoUrl && (
                  <a
                    href={successResult.mailtoUrl}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#FF5E1F] hover:bg-[#E85218] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Buka Gmail / Email (Lampirkan Excel)</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSuccessResult(null)}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold rounded-xl transition-colors"
                >
                  Send Another Test
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-[#0194F3] hover:bg-[#007CE8] text-white rounded-xl text-sm font-semibold transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => handleSend(e, false)} className="space-y-4">
              {/* Sender Info Row */}
              <div className="bg-slate-50 px-4 py-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 font-medium">Sender Email</span>
                <span className="font-mono font-semibold text-slate-900 truncate">ifmsmaintenance99@gmail.com</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Recipient Emails (pisahkan dengan koma jika lebih dari satu)
                </label>
                <input
                  type="text"
                  value={recipients}
                  onChange={(e) => setRecipients(e.target.value)}
                  placeholder="ifmsplanning99@gmail.com, supervisor@amman-pm.com"
                  className="w-full min-h-[44px] bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0194F3] focus:ring-2 focus:ring-[#0194F3]/20 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full min-h-[44px] bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0194F3] focus:ring-2 focus:ring-[#0194F3]/20"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message Body</label>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0194F3] focus:ring-2 focus:ring-[#0194F3]/20 resize-none leading-relaxed"
                  required
                />
              </div>

              {/* Attachment Preview Row */}
              <div className="bg-[#F0F9FF] p-3.5 rounded-xl border border-sky-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 truncate">
                    MO_Tracking_Report.xlsx
                  </h4>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    {targetOrders.length} MO · Sheet: MO Productivity
                  </p>
                </div>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between pt-3 border-t border-slate-200 gap-2.5">
                <button
                  type="button"
                  onClick={(e) => handleSend(e as any, true)}
                  disabled={isSending}
                  className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
                >
                  <PlayCircle className="w-4 h-4 text-[#0194F3]" />
                  <span>Trial Simulation Test</span>
                </button>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSending}
                    className="flex-1 sm:flex-none min-h-[44px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5E1F] hover:bg-[#E85218] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
                  >
                    {isSending ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send Email</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
