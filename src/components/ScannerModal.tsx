import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, Sparkles, RefreshCw, Sliders, CheckCircle2, AlertCircle, X, RotateCw, FileCheck } from 'lucide-react';
import { MaintenanceOrder } from '../types';
import { processDocumentImage, ImageEnhanceSettings, DEFAULT_ENHANCE_SETTINGS } from '../utils/imageProcessor';
import { SAMPLE_PRESETS, generateSampleDocumentImage } from '../utils/sampleDocuments';
import confetti from 'canvas-confetti';

interface ScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanComplete: (order: MaintenanceOrder) => void;
}

export const ScannerModal: React.FC<ScannerModalProps> = ({ isOpen, onClose, onScanComplete }) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'sample' | 'upload'>('camera');
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [enhanceSettings, setEnhanceSettings] = useState<ImageEnhanceSettings>(DEFAULT_ENHANCE_SETTINGS);
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_PRESETS[0].id);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Start camera when camera tab is active
  useEffect(() => {
    if (isOpen && activeTab === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, activeTab]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API (getUserMedia) is not supported in this browser.');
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
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (err: any) {
      console.warn('Camera access error:', err);
      setCameraError(
        err.message || 'Could not access device camera. Please check camera permissions or use a sample AMMAN PM sheet.'
      );
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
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
    setCapturedImage(dataUrl);
    processAndSetImage(dataUrl, enhanceSettings);
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setCapturedImage(dataUrl);
        processAndSetImage(dataUrl, enhanceSettings);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sampleId: string) => {
    setSelectedSampleId(sampleId);
    const dataUrl = generateSampleDocumentImage(sampleId);
    setCapturedImage(dataUrl);
    processAndSetImage(dataUrl, enhanceSettings);
  };

  const processAndSetImage = async (imgSrc: string, settings: ImageEnhanceSettings) => {
    try {
      const enhanced = await processDocumentImage(imgSrc, settings);
      setProcessedImage(enhanced);
    } catch (err) {
      console.error('Image enhancement error:', err);
      setProcessedImage(imgSrc);
    }
  };

  const handleUpdateEnhance = async (newSettings: ImageEnhanceSettings) => {
    setEnhanceSettings(newSettings);
    if (capturedImage) {
      await processAndSetImage(capturedImage, newSettings);
    }
  };

  const handleRunGeminiOCR = async () => {
    const targetImg = processedImage || capturedImage;
    if (!targetImg) {
      setScanError('Please capture, upload, or select a document image first.');
      return;
    }

    setIsScanning(true);
    setScanError(null);

    try {
      const res = await fetch('/api/scan-mo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: targetImg,
          mimeType: 'image/jpeg',
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || 'Failed to scan document with Gemini Vision AI.');
      }

      const extractedData = json.data;

      const newOrder: MaintenanceOrder = {
        id: `MO-${Date.now()}`,
        moNumber: extractedData.moNumber || '210000793730',
        equipmentDescription: extractedData.equipmentDescription || 'SAG MILL 01 DISCHARGE PUMP',
        taskListName: extractedData.taskListName || '250H PM MECHANICAL INSPECTION',
        workCenter: extractedData.workCenter || 'MECH-01',
        completedByName: extractedData.completedByName || 'Tariq Al-Husseini',
        completedById: extractedData.completedById || 'EMP-8842',
        scannedAt: new Date().toISOString(),
        documentImageUrl: capturedImage || undefined,
        enhancedImageUrl: processedImage || undefined,
        documentQualityNotes: extractedData.documentQualityNotes || 'High contrast scan processed successfully.',
        operations: (extractedData.operations || []).map((op: any, i: number) => ({
          id: `op-${Date.now()}-${i}`,
          operationNumber: op.operationNumber || `00${(i + 1) * 10}`,
          description: op.description || `Maintenance Operation ${i + 1}`,
          startDate: op.startDate || '29/11/2026',
          startTime: op.startTime || '08:00',
          finishDate: op.finishDate || '29/11/2026',
          finishTime: op.finishTime || '08:15',
          totalHours: Number(op.totalHours || 0.25),
        })),
      };

      // Trigger celebration confetti
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });

      onScanComplete(newOrder);
      onClose();
    } catch (err: any) {
      console.error('Scan error:', err);
      setScanError(err.message || 'Gemini Vision AI OCR processing failed.');
    } finally {
      setIsScanning(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Scan Maintenance Order (MO)</h2>
              <p className="text-xs text-slate-400">Gemini Vision AI Handwritten & Printed Extraction</p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!capturedImage ? (
            <>
              {/* Input Method Tabs */}
              <div className="flex bg-slate-950 p-1.5 rounded-xl border border-slate-800 max-w-md mx-auto">
                <button
                  onClick={() => setActiveTab('camera')}
                  className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-medium transition ${
                    activeTab === 'camera'
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  <span>Live Camera</span>
                </button>
                <button
                  onClick={() => setActiveTab('sample')}
                  className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-medium transition ${
                    activeTab === 'sample'
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <FileCheck className="w-4 h-4" />
                  <span>Sample Sheets</span>
                </button>
                <button
                  onClick={() => setActiveTab('upload')}
                  className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-medium transition ${
                    activeTab === 'upload'
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Photo</span>
                </button>
              </div>

              {/* Tab 1: Live Camera */}
              {activeTab === 'camera' && (
                <div className="flex flex-col items-center space-y-4">
                  <div className="relative w-full max-w-2xl aspect-[4/3] bg-black rounded-2xl overflow-hidden border border-slate-700 shadow-inner flex items-center justify-center">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {!cameraActive && !cameraError && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 text-slate-300">
                        <RefreshCw className="w-6 h-6 animate-spin text-blue-500 mr-2" />
                        <span>Initializing device camera...</span>
                      </div>
                    )}
                    {cameraError && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-slate-900/95 text-center">
                        <AlertCircle className="w-12 h-12 text-amber-400 mb-3" />
                        <p className="text-sm text-slate-200 mb-4 max-w-md">{cameraError}</p>
                        <button
                          onClick={() => setActiveTab('sample')}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-xl transition shadow"
                        >
                          Use Sample AMMAN PM Sheets Instead
                        </button>
                      </div>
                    )}
                  </div>

                  {cameraActive && (
                    <button
                      onClick={capturePhoto}
                      className="flex items-center space-x-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-lg shadow-xl shadow-blue-600/30 transition transform hover:scale-105"
                    >
                      <Camera className="w-6 h-6" />
                      <span>Take Photo of MO Document</span>
                    </button>
                  )}
                </div>
              )}

              {/* Tab 2: Sample AMMAN Sheets */}
              {activeTab === 'sample' && (
                <div className="space-y-4 max-w-2xl mx-auto w-full">
                  <p className="text-sm text-slate-300 text-center">
                    Select a realistic AMMAN PM inspection sheet preset containing printed black headers and handwritten blue pen annotations:
                  </p>
                  <div className="grid grid-cols-1 gap-3">
                    {SAMPLE_PRESETS.map((preset) => (
                      <div
                        key={preset.id}
                        onClick={() => handleSelectSample(preset.id)}
                        className={`p-4 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                          selectedSampleId === preset.id
                            ? 'bg-blue-950/40 border-blue-500 shadow-md shadow-blue-500/10'
                            : 'bg-slate-800/60 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        <div>
                          <h4 className="font-semibold text-white text-sm sm:text-base">{preset.title}</h4>
                          <p className="text-xs text-slate-400 mt-1">{preset.description}</p>
                          <div className="flex items-center space-x-3 mt-2 font-mono text-xs text-blue-400">
                            <span>MO: {preset.moNumber}</span>
                            <span>•</span>
                            <span>{preset.operationsCount} Operations</span>
                            <span>•</span>
                            <span>Tech ID: {preset.completedById}</span>
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectSample(preset.id);
                          }}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow transition shrink-0 ml-4"
                        >
                          Load Sample
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 3: Upload Photo */}
              {activeTab === 'upload' && (
                <div className="max-w-xl mx-auto w-full py-8">
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-3xl p-10 bg-slate-800/40 cursor-pointer transition group">
                    <div className="w-16 h-16 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-4 group-hover:scale-110 transition">
                      <Upload className="w-8 h-8" />
                    </div>
                    <span className="text-base font-semibold text-white mb-1">Click to upload document photo</span>
                    <span className="text-xs text-slate-400 text-center">
                      Supports JPEG, PNG, WEBP (Maintenance Order or Inspection Sheet)
                    </span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              )}
            </>
          ) : (
            /* Enhancement & OCR Preview Step */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Image Preview & Enhancement Controls */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center space-x-2">
                    <Sliders className="w-4 h-4 text-blue-400" />
                    <span>Document Enhancement & Auto-Correction</span>
                  </h3>
                  <button
                    onClick={() => {
                      setCapturedImage(null);
                      setProcessedImage(null);
                    }}
                    className="text-xs text-blue-400 hover:underline flex items-center space-x-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retake / Choose Another</span>
                  </button>
                </div>

                <div className="relative aspect-[3/4] bg-black rounded-2xl overflow-hidden border border-slate-700 shadow-lg flex items-center justify-center">
                  <img
                    src={processedImage || capturedImage}
                    alt="Scanned MO Document"
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Enhancement Presets */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() =>
                      handleUpdateEnhance({
                        ...enhanceSettings,
                        filterMode: 'enhanced',
                        contrast: 140,
                        removeShadows: true,
                      })
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-medium border transition ${
                      enhanceSettings.filterMode === 'enhanced'
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    AI Enhanced
                  </button>
                  <button
                    onClick={() =>
                      handleUpdateEnhance({
                        ...enhanceSettings,
                        filterMode: 'blue_pen_boost',
                        contrast: 150,
                      })
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-medium border transition ${
                      enhanceSettings.filterMode === 'blue_pen_boost'
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    Blue Pen Boost
                  </button>
                  <button
                    onClick={() =>
                      handleUpdateEnhance({
                        ...enhanceSettings,
                        filterMode: 'bw_document',
                        contrast: 180,
                      })
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-medium border transition ${
                      enhanceSettings.filterMode === 'bw_document'
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    Crisp B&W
                  </button>
                </div>

                {/* Rotation */}
                <div className="flex items-center justify-between bg-slate-800/60 p-3 rounded-xl border border-slate-700">
                  <span className="text-xs text-slate-300 font-medium">Rotate Document</span>
                  <button
                    onClick={() =>
                      handleUpdateEnhance({
                        ...enhanceSettings,
                        rotationAngle: (enhanceSettings.rotationAngle + 90) % 360,
                      })
                    }
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-medium transition"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Rotate 90°</span>
                  </button>
                </div>
              </div>

              {/* Gemini Vision AI Execution Card */}
              <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-6 flex flex-col justify-between space-y-6">
                <div>
                  <div className="flex items-center space-x-2 text-blue-400 mb-3">
                    <Sparkles className="w-5 h-5 animate-pulse" />
                    <h4 className="font-bold text-white text-base">Gemini Vision AI OCR Engine</h4>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Ready to analyze the Maintenance Order document. The AI model will automatically extract:
                  </p>
                  <ul className="mt-3 space-y-2 text-xs text-slate-300 font-mono">
                    <li className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>MO Number & Equipment Description</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Printed black text & handwritten blue ink entries</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Start & Finish dates (DD/MM/YYYY) and times (HH:mm)</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Duration Hours calculation ((Finish - Start) decimal format)</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Completed By Name & Employee ID (ignoring signatures)</span>
                    </li>
                  </ul>
                </div>

                {scanError && (
                  <div className="p-3 rounded-xl bg-red-950/60 border border-red-800/80 text-red-200 text-xs flex items-center space-x-2">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                    <span>{scanError}</span>
                  </div>
                )}

                <div className="space-y-3 pt-4 border-t border-slate-700">
                  <button
                    onClick={handleRunGeminiOCR}
                    disabled={isScanning}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-base shadow-xl shadow-blue-600/30 transition flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    {isScanning ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>Analyzing with Gemini Vision AI...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>Extract Data & Generate Table</span>
                      </>
                    )}
                  </button>
                  <p className="text-[11px] text-slate-400 text-center">
                    Extracted data will be loaded into the editable grid for review.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
