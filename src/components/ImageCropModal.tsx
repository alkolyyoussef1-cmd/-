import React, { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut, Move, Check, Upload } from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import type { LanguageCode } from '../types/tomox.ts';

interface ImageCropModalProps {
  lang: LanguageCode;
  mode: 'avatar' | 'banner' | 'family_avatar' | 'family_banner';
  initialFile: File;
  onClose: () => void;
  onUploaded: (url: string) => Promise<void> | void;
}

export function ImageCropModal({
  lang,
  mode,
  initialFile,
  onClose,
  onUploaded,
}: ImageCropModalProps) {
  const isBanner = mode === 'banner' || mode === 'family_banner';
  const outputWidth = isBanner ? 1200 : 512;
  const outputHeight = isBanner ? 420 : 512;
  const previewWidth = isBanner ? 340 : 260;
  const previewHeight = isBanner ? 119 : 260;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setImgEl(img);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
      };
      img.onerror = () => {
        setError(lang === 'ar' ? 'تعذر قراءة الصورة المختارة.' : 'Unable to decode selected image.');
      };
      img.src = String(reader.result || '');
    };
    reader.onerror = () => {
      setError(lang === 'ar' ? 'فشل فتح الصورة من الجهاز.' : 'Failed to open image file.');
    };
    reader.readAsDataURL(initialFile);
  }, [initialFile, lang]);

  const drawScene = (
    canvas: HTMLCanvasElement,
    image: HTMLImageElement,
    targetW: number,
    targetH: number,
    scaleFactor: number,
  ) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = targetW;
    canvas.height = targetH;

    ctx.fillStyle = '#091128';
    ctx.fillRect(0, 0, targetW, targetH);

    const coverScale = Math.max(targetW / image.width, targetH / image.height);
    const drawW = image.width * coverScale * zoom;
    const drawH = image.height * coverScale * zoom;

    const scaledX = offsetX * scaleFactor;
    const scaledY = offsetY * scaleFactor;

    const dx = (targetW - drawW) / 2 + scaledX;
    const dy = (targetH - drawH) / 2 + scaledY;

    ctx.drawImage(image, dx, dy, drawW, drawH);
  };

  useEffect(() => {
    if (!canvasRef.current || !imgEl) return;
    drawScene(canvasRef.current, imgEl, previewWidth, previewHeight, 1);
  }, [imgEl, zoom, offsetX, offsetY, previewWidth, previewHeight]);

  const handlePointerDown = (e: React.PointerEvent) => {
    setDragging(true);
    setDragStart({ x: e.clientX - offsetX, y: e.clientY - offsetY });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    setOffsetX(Math.max(-280, Math.min(280, e.clientX - dragStart.x)));
    setOffsetY(Math.max(-280, Math.min(280, e.clientY - dragStart.y)));
  };

  const handlePointerUp = () => setDragging(false);

  const handleSaveAndUpload = async () => {
    if (!imgEl) return;
    setError(null);
    setUploading(true);
    try {
      const exportCanvas = document.createElement('canvas');
      drawScene(exportCanvas, imgEl, outputWidth, outputHeight, outputWidth / previewWidth);
      const dataUrl = exportCanvas.toDataURL('image/webp', 0.9);

      const user = auth.currentUser;
      if (!user) {
        throw new Error(lang === 'ar' ? 'يرجى تسجيل الدخول لرفع الصور.' : 'Please sign in to upload media.');
      }
      const token = await user.getIdToken();
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dataUrl,
          kind: mode,
        }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || 'Upload failed.');
      }
      await onUploaded(json.url);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1226] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">
            {isBanner
              ? lang === 'ar'
                ? 'قص ومعاينة الغلاف'
                : 'Crop & Preview Banner'
              : lang === 'ar'
                ? 'قص ومعاينة الصورة'
                : 'Crop & Preview Photo'}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <Move className="w-3.5 h-3.5 text-violet-500" />
          <span>
            {lang === 'ar'
              ? 'اسحب الصورة لضبط الموضع واستخدم شريط التكبير قبل الحفظ.'
              : 'Drag to adjust position and zoom before saving.'}
          </span>
        </p>

        <div className="flex justify-center">
          <div
            className={`relative overflow-hidden border-2 border-violet-500/60 bg-slate-950 touch-none select-none cursor-grab active:cursor-grabbing ${
              isBanner ? 'rounded-xl' : 'rounded-full'
            }`}
            style={{ width: previewWidth, height: previewHeight }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <canvas ref={canvasRef} className="block w-full h-full" />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ZoomOut className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="range"
            min={1}
            max={2.6}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-violet-600 cursor-pointer"
          />
          <ZoomIn className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={uploading || !imgEl}
            onClick={handleSaveAndUpload}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {uploading ? <Upload className="w-3.5 h-3.5 animate-pulse" /> : <Check className="w-3.5 h-3.5" />}
            <span>{uploading ? (lang === 'ar' ? 'جاري الرفع...' : 'Uploading...') : lang === 'ar' ? 'حفظ ورفع الصورة' : 'Save & Upload'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
