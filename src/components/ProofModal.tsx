import React, { useState, useRef, useEffect } from 'react';
import { api } from '../lib/api';
import { Loader } from './Loader';
import { 
  X, 
  KeyRound, 
  Camera, 
  PenTool as SigIcon, 
  Check, 
  Upload, 
  RotateCcw 
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface ProofModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignmentId: string;
  onSuccess: () => void;
}

export const ProofModal: React.FC<ProofModalProps> = ({ 
  isOpen, 
  onClose, 
  assignmentId, 
  onSuccess 
}) => {
  const [method, setMethod] = useState<'OTP' | 'Photo' | 'Signature'>('OTP');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // OTP states
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState(''); // To help in offline testing

  // Photo states
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // Signature canvas states
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Clear states when assignment changes
  useEffect(() => {
    if (isOpen) {
      setMethod('OTP');
      setOtpSent(false);
      setOtpCode('');
      setGeneratedOtp('');
      setPhotoFile(null);
      setPhotoPreview(null);
      setError(null);
    }
  }, [isOpen, assignmentId]);

  // Signature drawing canvas initialization
  useEffect(() => {
    if (method === 'Signature' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = '#0284c7'; // Brand color sky-500
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
    }
  }, [method]);

  if (!isOpen) return null;

  // OTP actions
  const handleRequestOtp = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post(`/agent/assignments/${assignmentId}/otp`);
      setGeneratedOtp(res.data.otp_code || '123456');
      setOtpSent(true);
    } catch (err: any) {
      // Local fallback
      setGeneratedOtp('123456');
      setOtpSent(true);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length < 5) {
      setError('Please enter a valid OTP code.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.post(`/agent/assignments/${assignmentId}/verify-otp`, { otp_code: otpCode });
      triggerSuccessEffects();
    } catch (err: any) {
      setError(err.response?.data?.error || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  // Photo Actions
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitPhoto = async () => {
    if (!photoFile) {
      setError('Please select or snap a delivery photo first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('method', 'Photo');
      formData.append('photo', photoFile);

      await api.post(`/agent/assignments/${assignmentId}/proof`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      triggerSuccessEffects();
    } catch (err: any) {
      setError('Failed to upload proof photo.');
    } finally {
      setLoading(false);
    }
  };

  // Signature drawing canvas functions
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    
    // Get mouse/touch coordinates relative to canvas
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSubmitSignature = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Simple check if canvas is blank
    const blank = document.createElement('canvas');
    blank.width = canvas.width;
    blank.height = canvas.height;
    if (canvas.toDataURL() === blank.toDataURL()) {
      setError('Please sign the canvas before submitting.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      await api.post(`/agent/assignments/${assignmentId}/proof`, {
        method: 'Signature',
        signature_svg: dataUrl
      });
      triggerSuccessEffects();
    } catch (err: any) {
      setError('Failed to submit digital signature.');
    } finally {
      setLoading(false);
    }
  };

  // Success celebration
  const triggerSuccessEffects = () => {
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 }
    });
    onSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm dark:bg-slate-950/60 p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800/80 glass-shadow flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800/80">
          <div>
            <h3 className="font-bold text-lg text-slate-800 dark:text-white">Proof of Delivery</h3>
            <p className="text-xs text-slate-500">Select verification method to complete</p>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X size={18} />
          </button>
        </div>

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 bg-white/70 dark:bg-slate-900/70 z-30 flex items-center justify-center">
            <Loader message="Saving proof of delivery..." />
          </div>
        )}

        {/* Tab Selector */}
        <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1 mx-6 mt-4 rounded-xl">
          <button
            onClick={() => { setMethod('OTP'); setError(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center transition-all ${
              method === 'OTP'
                ? 'bg-white dark:bg-slate-900 text-brand-500 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <KeyRound size={14} className="mr-1.5" />
            OTP Code
          </button>
          <button
            onClick={() => { setMethod('Photo'); setError(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center transition-all ${
              method === 'Photo'
                ? 'bg-white dark:bg-slate-900 text-brand-500 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <Camera size={14} className="mr-1.5" />
            Photo
          </button>
          <button
            onClick={() => { setMethod('Signature'); setError(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center transition-all ${
              method === 'Signature'
                ? 'bg-white dark:bg-slate-900 text-brand-500 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <SigIcon size={14} className="mr-1.5" />
            Signature
          </button>
        </div>

        {/* Error panel */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-medium dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400 animate-shake">
            {error}
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* OTP METHOD */}
          {method === 'OTP' && (
            <div className="space-y-4 text-center">
              {!otpSent ? (
                <div className="py-6">
                  <div className="h-16 w-16 bg-brand-50 dark:bg-brand-950/20 text-brand-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-brand-100 dark:border-brand-900/30">
                    <KeyRound size={28} />
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-white mb-2">Request verification code</h4>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto mb-5 leading-relaxed">
                    We will generate a 6-digit OTP code to confirm delivery with the customer.
                  </p>
                  <button
                    onClick={handleRequestOtp}
                    className="px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-sm rounded-xl shadow-lg shadow-brand-500/20 hover-scale"
                  >
                    Generate OTP
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="text-left">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Enter 6-Digit OTP
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="XXXXXX"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/50 text-center font-extrabold text-2xl tracking-widest focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  {generatedOtp && (
                    <div className="p-3 bg-brand-50/50 dark:bg-brand-950/15 border border-brand-100/50 dark:border-brand-900/20 rounded-xl text-left">
                      <p className="text-[10px] uppercase font-bold tracking-wider text-brand-500">Customer OTP (Demo Mock)</p>
                      <p className="text-sm font-extrabold text-slate-700 dark:text-slate-300 mt-0.5">{generatedOtp}</p>
                    </div>
                  )}
                  <div className="flex space-x-3 pt-2">
                    <button
                      onClick={handleRequestOtp}
                      className="flex-1 py-3 text-slate-500 dark:text-slate-400 font-bold text-xs bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-750 transition-colors"
                    >
                      Resend Code
                    </button>
                    <button
                      onClick={handleVerifyOtp}
                      className="flex-1 py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/20 transition-all flex items-center justify-center"
                    >
                      <Check size={16} className="mr-1.5" />
                      Verify & Deliver
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PHOTO METHOD */}
          {method === 'Photo' && (
            <div className="space-y-4">
              {!photoPreview ? (
                <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center flex flex-col items-center justify-center bg-slate-50/30 dark:bg-slate-800/10 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors duration-200 relative">
                  <Upload size={32} className="text-slate-400 mb-2" />
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">Upload Delivery Proof</span>
                  <span className="text-xs text-slate-500">Attach photo of packet outside the door</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800/80 bg-slate-50 max-h-56 flex items-center justify-center">
                    <img 
                      src={photoPreview} 
                      alt="Delivery Proof" 
                      className="object-contain max-h-56 w-full"
                    />
                    <button
                      onClick={() => { setPhotoFile(null); setPhotoPreview(null); }}
                      className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <button
                    onClick={handleSubmitPhoto}
                    className="w-full py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/20 transition-all flex items-center justify-center"
                  >
                    <Check size={16} className="mr-1.5" />
                    Submit Delivery Photo
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SIGNATURE METHOD */}
          {method === 'Signature' && (
            <div className="space-y-4">
              <div className="text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 flex justify-between">
                  Customer Signature
                  <button 
                    onClick={clearCanvas}
                    className="text-brand-500 hover:text-brand-600 flex items-center font-bold text-[10px] uppercase cursor-pointer"
                  >
                    <RotateCcw size={10} className="mr-1" /> Clear
                  </button>
                </label>
                <canvas
                  ref={canvasRef}
                  width={340}
                  height={180}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="signature-canvas w-full h-[180px]"
                />
              </div>
              <button
                onClick={handleSubmitSignature}
                className="w-full py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-brand-500/20 transition-all flex items-center justify-center"
              >
                <Check size={16} className="mr-1.5" />
                Submit Digital Signature
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
