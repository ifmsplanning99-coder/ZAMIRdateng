import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  AlertCircle,
  FileSpreadsheet,
  Mail,
  Plus,
  Trash2,
  Save,
  RotateCw,
  CheckCircle2,
  ScanLine,
  ListChecks,
  FileText,
  Clock,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
  X,
  Zap,
  ZapOff,
  Focus,
} from 'lucide-react';
import { MaintenanceOrder, MaintenanceOperation } from '../types';
import { calculateDurationHours } from '../utils/duration';
import { downloadExcelReport } from '../utils/excelGenerator';
import { processDocumentImage, DEFAULT_ENHANCE_SETTINGS } from '../utils/imageProcessor';
import { SAMPLE_PRESETS, generateSampleDocumentImage } from '../utils/sampleDocuments';
import { runClientTesseractOCR } from '../utils/clientOcrFallback';
import confetti from 'canvas-confetti';

interface SimpleScanFlowProps {
  orders: MaintenanceOrder[];
  isMobileView?: boolean;
  onAddOrder: (order: MaintenanceOrder) => void;
  onUpdateOrder: (order: MaintenanceOrder) => void;
  onDeleteOrder: (orderId: string) => void;
  onResetAll: () => void;
  onOpenEmailModal: (orders: MaintenanceOrder[]) => void;
}

type AppTab = 'scan' | 'review' | 'queue';

export const SimpleScanFlow: React.FC<SimpleScanFlowProps> = ({
  orders,
  isMobileView = false,
  onAddOrder,
  onUpdateOrder,
  onDeleteOrder,
  onResetAll,
  onOpenEmailModal,
}) => {
  const [activeMainTab, setActiveMainTab] = useState<AppTab>(orders.length > 0 ? 'review' : 'scan');
  const [isLoadingOCR, setIsLoadingOCR] = useState<boolean>(false);
  const [scanSourceMode, setScanSourceMode] = useState<'camera' | 'sample' | 'upload'>('camera');
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraFullScreen, setIsCameraFullScreen] = useState<boolean>(false);
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number } | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [currentOrder, setCurrentOrder] = useState<MaintenanceOrder | null>(orders[0] || null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Sync currentOrder when orders array updates
  useEffect(() => {
    if (orders.length === 0) {
      setCurrentOrder(null);
      if (activeMainTab === 'review') {
        setActiveMainTab('scan');
      }
    } else if (!currentOrder || !orders.some((o) => o.id === currentOrder.id)) {
      setCurrentOrder(orders[0]);
    }
  }, [orders]);

  // Camera lifecycle
  useEffect(() => {
    if (activeMainTab === 'scan' && !isLoadingOCR && scanSourceMode === 'camera') {
      startCamera();
    } else {
      stopCamera();
      setIsCameraFullScreen(false);
    }
    return () => {
      stopCamera();
    };
  }, [activeMainTab, isLoadingOCR, scanSourceMode]);

  // Re-attach live MediaStream whenever inline vs full-screen <video> mounts
  useEffect(() => {
    if (videoRef.current && mediaStreamRef.current) {
      videoRef.current.srcObject = mediaStreamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraFullScreen, cameraActive]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Kamera browser tidak tersedia.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      mediaStreamRef.current = stream;

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        try {
          const capabilities = (videoTrack.getCapabilities?.() || {}) as Record<string, any>;
          setTorchSupported(Boolean(capabilities.torch));
          if (Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes('continuous')) {
            await videoTrack.applyConstraints({
              advanced: [{ focusMode: 'continuous' } as any],
            });
          }
        } catch {
          // Ignore unsupported camera capability constraints
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);
    } catch {
      setCameraError('Akses kamera tidak tersedia di perangkat ini. Gunakan Upload Foto atau Contoh Form AMMAN.');
      setCameraActive(false);
      setIsCameraFullScreen(false);
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setTorchSupported(false);
  };

  const toggleTorch = async () => {
    const track = mediaStreamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const nextState = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: nextState } as any] });
      setTorchOn(nextState);
    } catch {
      // Ignore if device rejects torch toggle
    }
  };

  const handleTapToFocus = async (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setFocusPoint({ x, y });
    setTimeout(() => setFocusPoint(null), 900);

    const track = mediaStreamRef.current?.getVideoTracks()[0];
    if (track) {
      try {
        const capabilities = (track.getCapabilities?.() || {}) as Record<string, any>;
        if (Array.isArray(capabilities.focusMode)) {
          const mode = capabilities.focusMode.includes('single-shot')
            ? 'single-shot'
            : capabilities.focusMode.includes('continuous')
            ? 'continuous'
            : null;
          if (mode) {
            await track.applyConstraints({ advanced: [{ focusMode: mode } as any] });
          }
        }
      } catch {
        // Ignore if manual focus constraint is unsupported
      }
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    setIsCameraFullScreen(false);
    setCapturedImage(dataUrl);
    processAndRunOCR(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      setScanError('File yang dipilih bukan gambar. Silakan pilih file foto JPG atau PNG.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setScanError('Gagal membaca file gambar dari perangkat.');
    };
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setCapturedImage(dataUrl);
        processAndRunOCR(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sampleId: string) => {
    const dataUrl = generateSampleDocumentImage(sampleId);
    setCapturedImage(dataUrl);
    processAndRunOCR(dataUrl);
  };

  const processAndRunOCR = async (imgSrc: string) => {
    setIsLoadingOCR(true);
    setScanError(null);
    stopCamera();

    try {
      let payloadImage = imgSrc;
      try {
        const enhanced = await processDocumentImage(imgSrc, DEFAULT_ENHANCE_SETTINGS);
        if (enhanced) {
          payloadImage = enhanced;
        }
      } catch (imgErr) {
        console.warn('Image enhancement fallback to raw image:', imgErr);
      }

      const mimeMatch = payloadImage.match(/^data:([^;]+);base64,/);
      const detectedMime = mimeMatch ? mimeMatch[1] : 'image/jpeg';

      let extracted: any = null;
      let usedFallbackOcr = false;

      try {
        const res = await fetch('/api/scan-mo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: payloadImage,
            mimeType: detectedMime,
          }),
        });

        const rawText = await res.text();
        let json: any = null;
        try {
          json = rawText ? JSON.parse(rawText) : null;
        } catch {
          if (res.status === 404) {
            usedFallbackOcr = true;
          } else {
            throw new Error(
              res.status === 413
                ? 'Ukuran foto terlalu besar. Coba gunakan foto dengan resolusi lebih kecil.'
                : `Respons server tidak valid (HTTP ${res.status}). Silakan coba lagi.`
            );
          }
        }

        if (!usedFallbackOcr) {
          if (res.status === 404) {
            usedFallbackOcr = true;
          } else if (!res.ok || !json?.data) {
            throw new Error(json?.error || `Proses OCR gagal (HTTP ${res.status}).`);
          } else {
            extracted = json.data;
          }
        }
      } catch (networkErr: any) {
        if (networkErr instanceof TypeError || /404/.test(String(networkErr?.message || ''))) {
          usedFallbackOcr = true;
        } else {
          throw networkErr;
        }
      }

      if (usedFallbackOcr || !extracted) {
        extracted = await runClientTesseractOCR(payloadImage);
      }

      const enhanced = payloadImage;

      const newOrder: MaintenanceOrder = {
        id: `MO-${Date.now()}`,
        moNumber: extracted.moNumber || '',
        equipmentDescription: extracted.equipmentDescription || 'Equipment Inspection',
        taskListName: extracted.taskListName || 'Standard Task List',
        workCenter: extracted.workCenter || 'MECH-01',
        completedByName: extracted.completedByName || 'Technician',
        completedById: extracted.completedById || '',
        scannedAt: new Date().toISOString(),
        documentImageUrl: imgSrc,
        enhancedImageUrl: enhanced,
        documentQualityNotes: usedFallbackOcr
          ? 'Diproses via OCR lokal (browser).'
          : 'Processed successfully.',
        operations: (extracted.operations || []).map((op: any, i: number) => {
          const sDate = op.startDate || '29/11/2026';
          const sTime = op.startTime || '08:00';
          const fDate = op.finishDate || '29/11/2026';
          const fTime = op.finishTime || '08:15';
          const calcHours =
            typeof op.totalHours === 'number' && !isNaN(op.totalHours) && op.totalHours > 0
              ? op.totalHours
              : calculateDurationHours(sDate, sTime, fDate, fTime);
          return {
            id: `op-${Date.now()}-${i}`,
            operationNumber: op.operationNumber || String((i + 1) * 10),
            description: op.description || '',
            startDate: sDate,
            startTime: sTime,
            finishDate: fDate,
            finishTime: fTime,
            totalHours: Number(calcHours.toFixed(2)),
            id1: op.id1 || extracted.completedById || '',
            id2: op.id2 || extracted.secondaryId || '',
            id3: op.id3 || '',
          };
        }),
      };

      onAddOrder(newOrder);
      setCurrentOrder(newOrder);
      setActiveMainTab('review');

      confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.6 },
      });
    } catch (err: any) {
      console.error('Scan error:', err);
      setScanError(err.message || 'Gagal memproses dokumen.');
    } finally {
      setIsLoadingOCR(false);
    }
  };

  const handleHeaderChange = (field: keyof MaintenanceOrder, value: string) => {
    if (!currentOrder) return;
    const updated = { ...currentOrder, [field]: value };
    setCurrentOrder(updated);
    onUpdateOrder(updated);
  };

  const handleOperationChange = (opId: string, field: keyof MaintenanceOperation, value: any) => {
    if (!currentOrder) return;
    const updatedOps = currentOrder.operations.map((op) => {
      if (op.id === opId) {
        const updatedOp = { ...op, [field]: value };
        if (field === 'startDate' || field === 'startTime' || field === 'finishDate' || field === 'finishTime') {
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
    const updatedOrder = { ...currentOrder, operations: updatedOps };
    setCurrentOrder(updatedOrder);
    onUpdateOrder(updatedOrder);
  };

  const handleAddOperation = () => {
    if (!currentOrder) return;
    const newOp: MaintenanceOperation = {
      id: `op-${Date.now()}`,
      operationNumber: String((currentOrder.operations.length + 1) * 10).padStart(4, '0'),
      description: '',
      startDate: '29/11/2026',
      startTime: '08:00',
      finishDate: '29/11/2026',
      finishTime: '08:15',
      totalHours: 0.25,
      id1: currentOrder.completedById || '',
      id2: currentOrder.operations[0]?.id2 || '',
      id3: '',
    };
    const updatedOrder = { ...currentOrder, operations: [...currentOrder.operations, newOp] };
    setCurrentOrder(updatedOrder);
    onUpdateOrder(updatedOrder);
  };

  const handleDeleteOperation = (opId: string) => {
    if (!currentOrder) return;
    const updatedOrder = {
      ...currentOrder,
      operations: currentOrder.operations.filter((op) => op.id !== opId),
    };
    setCurrentOrder(updatedOrder);
    onUpdateOrder(updatedOrder);
  };

  const handleSave = () => {
    if (currentOrder) {
      onUpdateOrder(currentOrder);
    }
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleRefresh = () => {
    onResetAll();
    setCurrentOrder(null);
    setCapturedImage(null);
    setScanError(null);
    setActiveMainTab('scan');
  };

  const totalAllHours = orders.reduce(
    (sum, o) => sum + (o.operations || []).reduce((opSum, op) => opSum + (Number(op.totalHours) || 0), 0),
    0
  );

  const totalAllOps = orders.reduce((sum, o) => sum + (o.operations?.length || 0), 0);

  return (
    <div className={`flex flex-col flex-1 ${isMobileView ? 'gap-3' : 'min-h-full pb-24 md:pb-8'}`}>
      {/* TOP ACTION SUMMARY BAR (Shopee / Traveloka Quick Status Strip) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-4 shadow-sm flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500 font-medium">Antrian Laporan MO</p>
          <p className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums">
            {orders.length} MO · {totalAllOps} Ops · {totalAllHours.toFixed(2)} Jam
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isMobileView && (
            <div className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl mr-2">
              <button
                type="button"
                onClick={() => setActiveMainTab('scan')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeMainTab === 'scan'
                    ? 'bg-white text-[#0194F3] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1. Scan MO
              </button>
              <button
                type="button"
                onClick={() => currentOrder && setActiveMainTab('review')}
                disabled={!currentOrder}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40 ${
                  activeMainTab === 'review'
                    ? 'bg-white text-[#0194F3] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2. Hasil Scan
              </button>
              <button
                type="button"
                onClick={() => setActiveMainTab('queue')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeMainTab === 'queue'
                    ? 'bg-white text-[#0194F3] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                3. Daftar MO ({orders.length})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
            title="Hapus semua data dan mulai ulang"
          >
            <RotateCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ============================================================
          TAB 1: SCAN MO (SHOPEE / TRAVELOKA SERVICE MENU & CAMERA)
         ============================================================ */}
      {activeMainTab === 'scan' && (
        <div className="space-y-4">
          {isLoadingOCR ? (
            /* LOADING STATE */
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 text-center space-y-5 shadow-sm max-w-xl mx-auto">
              {capturedImage && (
                <div className="w-32 h-40 mx-auto rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={capturedImage}
                    alt="Dokumen MO sedang diproses"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
              <div className="space-y-2">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#E6F4FE] text-[#0194F3]">
                  <ScanLine className="w-6 h-6 animate-bounce" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Memproses OCR Dokumen MO...</h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                  Membaca nomor MO, waktu mulai & selesai (tulisan tangan biru), durasi jam, serta ID#1 dan ID#2.
                </p>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div className="bg-[#0194F3] h-full rounded-full animate-pulse w-3/4" />
              </div>
            </div>
          ) : (
            <>
              {/* Traveloka / Shopee Style 3-Icon Quick Action Tiles */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900 mb-3">Pilih Metode Scan Dokumen</h2>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setScanSourceMode('camera');
                      if (cameraActive) {
                        setIsCameraFullScreen(true);
                      }
                    }}
                    className={`min-h-[76px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors ${
                      scanSourceMode === 'camera'
                        ? 'bg-[#E6F4FE] border-[#0194F3] text-[#0194F3]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Camera className="w-6 h-6" />
                    <span className="text-xs font-bold leading-tight">Kamera HP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScanSourceMode('upload')}
                    className={`min-h-[76px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors ${
                      scanSourceMode === 'upload'
                        ? 'bg-[#E6F4FE] border-[#0194F3] text-[#0194F3]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Upload className="w-6 h-6" />
                    <span className="text-xs font-bold leading-tight">Galeri / Foto</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScanSourceMode('sample')}
                    className={`min-h-[76px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center transition-colors ${
                      scanSourceMode === 'sample'
                        ? 'bg-[#E6F4FE] border-[#0194F3] text-[#0194F3]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <FileText className="w-6 h-6" />
                    <span className="text-xs font-bold leading-tight">Contoh Form</span>
                  </button>
                </div>
              </div>

              {/* Active Source Panel */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                {scanSourceMode === 'camera' && (
                  <div className="space-y-4">
                    <div
                      onClick={() => {
                        if (cameraActive) setIsCameraFullScreen(true);
                      }}
                      className={`relative w-full aspect-[4/3] bg-slate-900 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center ${
                        cameraActive ? 'cursor-pointer' : ''
                      }`}
                    >
                      {!isCameraFullScreen && (
                        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                      )}

                      {cameraActive && !isCameraFullScreen && (
                        <div className="absolute top-2.5 right-2.5 bg-black/65 backdrop-blur-xs text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 pointer-events-none">
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>Ketuk untuk Layar Penuh</span>
                        </div>
                      )}

                      {cameraError && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center p-5 bg-slate-900/95 text-center space-y-3">
                          <AlertCircle className="w-10 h-10 text-amber-400" />
                          <p className="text-sm text-white leading-relaxed">{cameraError}</p>
                          <div className="flex flex-wrap justify-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setScanSourceMode('upload');
                              }}
                              className="min-h-[44px] px-4 py-2 bg-[#0194F3] text-white text-xs font-bold rounded-xl"
                            >
                              Upload Foto
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setScanSourceMode('sample');
                              }}
                              className="min-h-[44px] px-4 py-2 bg-white text-slate-900 text-xs font-bold rounded-xl"
                            >
                              Pakai Contoh Form
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {cameraActive && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setIsCameraFullScreen(true)}
                          className="w-full min-h-[52px] rounded-xl bg-[#0194F3] hover:bg-[#007CE8] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                        >
                          <Maximize2 className="w-5 h-5" />
                          <span>Ambil Foto (Layar Penuh)</span>
                        </button>
                        <button
                          type="button"
                          onClick={capturePhoto}
                          className="w-full min-h-[52px] rounded-xl bg-[#FF5E1F] hover:bg-[#E85218] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                        >
                          <Camera className="w-5 h-5" />
                          <span>Foto Langsung</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {scanSourceMode === 'upload' && (
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#0194F3] rounded-2xl p-8 bg-slate-50 cursor-pointer text-center space-y-2 transition-colors">
                    <div className="w-12 h-12 rounded-full bg-[#E6F4FE] text-[#0194F3] flex items-center justify-center">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                    <span className="text-sm font-bold text-slate-900">Pilih Foto Dokumen MO</span>
                    <span className="text-xs text-slate-500">Pilih foto dari galeri HP, folder laptop, atau kamera</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                )}

                {scanSourceMode === 'sample' && (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600">
                      Pilih salah satu lembar AMMAN PM untuk uji coba ekstraksi OCR:
                    </p>
                    {SAMPLE_PRESETS.map((preset) => (
                      <div
                        key={preset.id}
                        onClick={() => handleSelectSample(preset.id)}
                        className="p-4 rounded-xl bg-slate-50 hover:bg-[#E6F4FE]/60 border border-slate-200 hover:border-[#0194F3] cursor-pointer flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <h3 className="text-sm font-bold text-slate-900 leading-snug">{preset.title}</h3>
                          <p className="text-xs text-slate-600 font-mono tabular-nums">
                            MO {preset.moNumber} · {preset.operationsCount} Ops · ID {preset.completedById}
                          </p>
                        </div>
                        <span className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0194F3] text-white text-xs font-bold flex items-center shrink-0">
                          Scan
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {scanError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{scanError}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================
          TAB 2: HASIL SCAN (READABLE MOBILE CARDS + DESKTOP TABLE)
         ============================================================ */}
      {activeMainTab === 'review' && currentOrder && (
        <div className="space-y-4">
          {/* Traveloka Ticket-Style MO Summary Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-[#0194F3]">Hasil Scan Maintenance Order</p>
                <h2 className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums tracking-tight">
                  {currentOrder.moNumber}
                </h2>
                <p className="text-sm font-medium text-slate-700 leading-snug">
                  {currentOrder.equipmentDescription}
                </p>
                <p className="text-xs text-slate-500">
                  {currentOrder.taskListName} · Work Center {currentOrder.workCenter}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {saveSuccess && (
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Tersimpan</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Save className="w-4 h-4 text-emerald-600" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMainTab('scan')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0194F3] hover:bg-[#007CE8] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  <span>Scan Lagi</span>
                </button>
              </div>
            </div>

            {/* Editable MO Header Fields */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">MO Number</label>
                <input
                  type="text"
                  value={currentOrder.moNumber}
                  onChange={(e) => handleHeaderChange('moNumber', e.target.value)}
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-[#0194F3]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Completed By (ID#1)</label>
                <input
                  type="text"
                  value={currentOrder.completedById}
                  onChange={(e) => handleHeaderChange('completedById', e.target.value)}
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-bold text-[#0194F3] focus:outline-none focus:border-[#0194F3]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Equipment</label>
                <input
                  type="text"
                  value={currentOrder.equipmentDescription}
                  onChange={(e) => handleHeaderChange('equipmentDescription', e.target.value)}
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#0194F3]"
                />
              </div>
            </div>
          </div>

          {/* Operations Section Header */}
          <div className="flex items-center justify-between px-1">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Detail Operasi ({currentOrder.operations.length} Baris)
              </h3>
              <p className="text-xs text-slate-500">Semua kolom tampil jelas dan bisa diedit langsung</p>
            </div>
            <button
              type="button"
              onClick={handleAddOperation}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4 text-[#0194F3]" />
              <span>Tambah Baris</span>
            </button>
          </div>

          {/* MOBILE / ANDROID READABLE CARD LIST (Used on small screens OR whenever Android View simulator is active) */}
          <div className={isMobileView ? 'space-y-3' : 'space-y-3 md:hidden'}>
            {currentOrder.operations.map((op, idx) => (
              <div
                key={op.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3"
              >
                {/* Card Top Row: Ops Num + Duration + Delete */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-500">Ops Num #{idx + 1}</span>
                      <input
                        type="text"
                        value={op.operationNumber}
                        onChange={(e) => handleOperationChange(op.id, 'operationNumber', e.target.value)}
                        className="w-24 min-h-[40px] bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-sm font-mono font-bold text-slate-900 mt-0.5"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-500">Durasi (Jam)</span>
                      <div className="flex items-center gap-1 mt-0.5">
                        <input
                          type="number"
                          step="0.05"
                          value={op.totalHours}
                          onChange={(e) =>
                            handleOperationChange(op.id, 'totalHours', parseFloat(e.target.value) || 0)
                          }
                          className="w-20 min-h-[40px] bg-emerald-50 border border-emerald-300 rounded-lg px-2.5 py-1 text-sm font-mono font-bold text-emerald-700 tabular-nums"
                        />
                        <span className="text-xs font-semibold text-slate-600">jam</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteOperation(op.id)}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center transition-colors"
                    aria-label="Hapus baris"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Start & Finish Full-Width Readable Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Start (Mulai)</label>
                    <input
                      type="text"
                      value={`${op.startDate} ${op.startTime}`.trim()}
                      onChange={(e) => {
                        const parts = e.target.value.split(' ');
                        handleOperationChange(op.id, 'startDate', parts[0] || '');
                        handleOperationChange(op.id, 'startTime', parts[1] || '');
                      }}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-semibold text-[#0194F3] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Finish (Selesai)</label>
                    <input
                      type="text"
                      value={`${op.finishDate} ${op.finishTime}`.trim()}
                      onChange={(e) => {
                        const parts = e.target.value.split(' ');
                        handleOperationChange(op.id, 'finishDate', parts[0] || '');
                        handleOperationChange(op.id, 'finishTime', parts[1] || '');
                      }}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono font-semibold text-[#0194F3] tabular-nums"
                    />
                  </div>
                </div>

                {/* ID#1, ID#2, ID#3 Clearly Labeled */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">ID#1</label>
                    <input
                      type="text"
                      value={op.id1 || currentOrder.completedById}
                      onChange={(e) => handleOperationChange(op.id, 'id1', e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">ID#2</label>
                    <input
                      type="text"
                      value={op.id2 || ''}
                      onChange={(e) => handleOperationChange(op.id, 'id2', e.target.value)}
                      placeholder="-"
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">ID#3</label>
                    <input
                      type="text"
                      value={op.id3 || ''}
                      onChange={(e) => handleOperationChange(op.id, 'id3', e.target.value)}
                      placeholder="-"
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono text-slate-900"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* DESKTOP CLEAN TABLE (Shown only on wide Desktop mode) */}
          {!isMobileView && (
            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 text-xs font-bold border-b border-slate-200">
                      <th className="py-3.5 px-3">MO</th>
                      <th className="py-3.5 px-3">Ops Num</th>
                      <th className="py-3.5 px-3">Start</th>
                      <th className="py-3.5 px-3">Finish</th>
                      <th className="py-3.5 px-3">Duration (h)</th>
                      <th className="py-3.5 px-3">ID#1</th>
                      <th className="py-3.5 px-3">ID#2</th>
                      <th className="py-3.5 px-3">ID#3</th>
                      <th className="py-3.5 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm text-slate-900">
                    {currentOrder.operations.map((op) => (
                      <tr key={op.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 w-32">
                          <input
                            type="text"
                            value={currentOrder.moNumber}
                            onChange={(e) => handleHeaderChange('moNumber', e.target.value)}
                            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-slate-900"
                          />
                        </td>
                        <td className="py-2.5 px-3 w-24">
                          <input
                            type="text"
                            value={op.operationNumber}
                            onChange={(e) => handleOperationChange(op.id, 'operationNumber', e.target.value)}
                            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-slate-900"
                          />
                        </td>
                        <td className="py-2.5 px-3 w-40">
                          <input
                            type="text"
                            value={`${op.startDate} ${op.startTime}`.trim()}
                            onChange={(e) => {
                              const parts = e.target.value.split(' ');
                              handleOperationChange(op.id, 'startDate', parts[0] || '');
                              handleOperationChange(op.id, 'startTime', parts[1] || '');
                            }}
                            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono font-semibold text-[#0194F3]"
                          />
                        </td>
                        <td className="py-2.5 px-3 w-40">
                          <input
                            type="text"
                            value={`${op.finishDate} ${op.finishTime}`.trim()}
                            onChange={(e) => {
                              const parts = e.target.value.split(' ');
                              handleOperationChange(op.id, 'finishDate', parts[0] || '');
                              handleOperationChange(op.id, 'finishTime', parts[1] || '');
                            }}
                            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono font-semibold text-[#0194F3]"
                          />
                        </td>
                        <td className="py-2.5 px-3 w-28">
                          <input
                            type="number"
                            step="0.05"
                            value={op.totalHours}
                            onChange={(e) =>
                              handleOperationChange(op.id, 'totalHours', parseFloat(e.target.value) || 0)
                            }
                            className="w-24 min-h-[40px] bg-emerald-50 border border-emerald-300 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-emerald-700"
                          />
                        </td>
                        <td className="py-2.5 px-3 w-28">
                          <input
                            type="text"
                            value={op.id1 || currentOrder.completedById}
                            onChange={(e) => handleOperationChange(op.id, 'id1', e.target.value)}
                            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-900"
                          />
                        </td>
                        <td className="py-2.5 px-3 w-28">
                          <input
                            type="text"
                            value={op.id2 || ''}
                            onChange={(e) => handleOperationChange(op.id, 'id2', e.target.value)}
                            placeholder="-"
                            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-900"
                          />
                        </td>
                        <td className="py-2.5 px-3 w-28">
                          <input
                            type="text"
                            value={op.id3 || ''}
                            onChange={(e) => handleOperationChange(op.id, 'id3', e.target.value)}
                            placeholder="-"
                            className="w-full min-h-[40px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-900"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-center w-16">
                          <button
                            type="button"
                            onClick={() => handleDeleteOperation(op.id)}
                            className="min-w-[40px] min-h-[40px] rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center mx-auto"
                            aria-label="Delete row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Shopee / Traveloka Checkout-Style Bottom Export & Email Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 font-medium">Total Semua MO Terscan ({orders.length})</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {totalAllHours.toFixed(2)} Jam Kerja
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => downloadExcelReport(orders, `AMMAN_MO_Tracking_Report.xlsx`)}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <FileSpreadsheet className="w-5 h-5" />
                <span>Simpan Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenEmailModal(orders)}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#FF5E1F] hover:bg-[#E85218] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Mail className="w-5 h-5" />
                <span>Kirim ke Email ({orders.length} MO)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 3: DAFTAR MO (SHOPEE CART / TRAVELOKA MY BOOKINGS LIST)
         ============================================================ */}
      {activeMainTab === 'queue' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
              <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <ListChecks className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Belum Ada MO yang Di-Scan</h3>
                <p className="text-sm text-slate-500">
                  Silakan scan dokumen Maintenance Order terlebih dahulu untuk mengisi daftar laporan Excel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveMainTab('scan')}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0194F3] hover:bg-[#007CE8] text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <Camera className="w-5 h-5" />
                <span>Mulai Scan MO</span>
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {orders.map((order) => {
                  const orderHours = (order.operations || []).reduce(
                    (acc, op) => acc + (Number(op.totalHours) || 0),
                    0
                  );
                  const isSelected = currentOrder?.id === order.id;

                  return (
                    <div
                      key={order.id}
                      onClick={() => {
                        setCurrentOrder(order);
                        setActiveMainTab('review');
                      }}
                      className={`bg-white border rounded-2xl p-4 shadow-sm cursor-pointer transition-colors space-y-3 ${
                        isSelected ? 'border-[#0194F3] ring-1 ring-[#0194F3]' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                            <span className="font-bold text-[#0194F3] text-base tabular-nums">{order.moNumber}</span>
                            <span aria-hidden="true">·</span>
                            <span>{order.workCenter}</span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 leading-snug">
                            {order.equipmentDescription}
                          </h4>
                          <p className="text-xs text-slate-500 leading-snug">{order.taskListName}</p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteOrder(order.id);
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-xl bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center shrink-0"
                          aria-label={`Hapus MO ${order.moNumber}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{order.operations?.length || 0} Ops</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-emerald-700 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {orderHours.toFixed(2)} jam
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>ID#1: {order.completedById}</span>
                        </div>
                        <span className="text-[#0194F3] font-sans font-semibold flex items-center gap-0.5 shrink-0">
                          Edit <ChevronRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Consolidated Action Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveMainTab('scan')}
                    className="min-h-[48px] px-4 py-3 rounded-xl bg-[#0194F3] hover:bg-[#007CE8] text-white text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <Plus className="w-5 h-5" />
                    <span>Scan MO Baru</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadExcelReport(orders, `AMMAN_MO_Tracking_Report.xlsx`)}
                    className="min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                    <span>Download Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEmailModal(orders)}
                    className="min-h-[48px] px-4 py-3 rounded-xl bg-[#FF5E1F] hover:bg-[#E85218] text-white text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <Mail className="w-5 h-5" />
                    <span>Kirim Email</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================
          SHOPEE / TRAVELOKA STICKY BOTTOM TAB BAR (MOBILE & ANDROID VIEW)
         ============================================================ */}
      <nav
        aria-label="Mobile navigation"
        className={`${
          isMobileView ? 'sticky -mx-3 -mb-3 bottom-0 mt-auto' : 'fixed bottom-0 left-0 right-0 md:hidden'
        } z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3 h-16 shrink-0`}
      >
        <button
          type="button"
          onClick={() => setActiveMainTab('scan')}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
            activeMainTab === 'scan' ? 'text-[#0194F3]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Camera className="w-5 h-5" />
          <span>Scan MO</span>
        </button>

        <button
          type="button"
          onClick={() => currentOrder && setActiveMainTab('review')}
          disabled={!currentOrder}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors disabled:opacity-40 ${
            activeMainTab === 'review' ? 'text-[#0194F3]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-5 h-5" />
          <span>Hasil Scan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('queue')}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
            activeMainTab === 'queue' ? 'text-[#0194F3]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <ListChecks className="w-5 h-5" />
          <span>Daftar ({orders.length})</span>
        </button>
      </nav>

      {/* ============================================================
          FULL-SCREEN CAMERA VIEWFINDER FOR DOCUMENT FOCUS
         ============================================================ */}
      {isCameraFullScreen && cameraActive && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col select-none">
          {/* Top Overlay Controls */}
          <div className="absolute top-0 left-0 right-0 z-20 p-4 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent">
            <button
              type="button"
              onClick={() => setIsCameraFullScreen(false)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-black/50 hover:bg-black/70 text-white text-xs font-bold flex items-center gap-1.5 backdrop-blur-xs"
            >
              <X className="w-4 h-4" />
              <span>Tutup</span>
            </button>

            <span className="text-xs font-semibold text-white/95 bg-black/45 px-3 py-1.5 rounded-full backdrop-blur-xs flex items-center gap-1.5">
              <Focus className="w-3.5 h-3.5 text-sky-400" />
              <span>Ketuk layar untuk fokus</span>
            </span>

            {torchSupported ? (
              <button
                type="button"
                onClick={toggleTorch}
                className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center backdrop-blur-xs ${
                  torchOn ? 'bg-amber-400 text-slate-900' : 'bg-black/50 text-white'
                }`}
                aria-label="Lampu Flash"
              >
                {torchOn ? <Zap className="w-5 h-5" /> : <ZapOff className="w-5 h-5" />}
              </button>
            ) : (
              <div className="w-[44px]" />
            )}
          </div>

          {/* Full-Screen Live Video + Tap-to-Focus */}
          <div
            onClick={handleTapToFocus}
            className="relative flex-1 w-full h-full overflow-hidden flex items-center justify-center cursor-crosshair"
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* Document Alignment Corner Guides */}
            <div className="pointer-events-none absolute inset-6 sm:inset-12 border border-white/25 rounded-2xl">
              <div className="absolute -top-0.5 -left-0.5 w-8 h-8 border-t-4 border-l-4 border-[#0194F3] rounded-tl-xl" />
              <div className="absolute -top-0.5 -right-0.5 w-8 h-8 border-t-4 border-r-4 border-[#0194F3] rounded-tr-xl" />
              <div className="absolute -bottom-0.5 -left-0.5 w-8 h-8 border-b-4 border-l-4 border-[#0194F3] rounded-bl-xl" />
              <div className="absolute -bottom-0.5 -right-0.5 w-8 h-8 border-b-4 border-r-4 border-[#0194F3] rounded-br-xl" />
            </div>

            {/* Tap-to-Focus Reticle */}
            {focusPoint && (
              <div
                style={{ left: focusPoint.x - 32, top: focusPoint.y - 32 }}
                className="pointer-events-none absolute w-16 h-16 border-2 border-amber-400 rounded-xl shadow-lg animate-ping"
              />
            )}
          </div>

          {/* Bottom Shutter Bar */}
          <div className="bg-black/85 backdrop-blur-md px-5 py-5 pb-7 flex items-center justify-center gap-4 border-t border-white/10">
            <button
              type="button"
              onClick={capturePhoto}
              className="w-full max-w-md min-h-[58px] rounded-2xl bg-[#FF5E1F] hover:bg-[#E85218] text-white font-bold text-base shadow-lg flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform"
            >
              <Camera className="w-6 h-6" />
              <span>Ambil Foto &amp; Scan OCR</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
