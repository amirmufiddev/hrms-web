'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, AlertCircle } from 'lucide-react';
import { Modal, ModalFooter } from '../ui/Modal';
import { Button } from '../ui';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (base64Photo: string) => void;
  title: string;
  loading: boolean;
}

export function CameraModal({ isOpen, onClose, onCapture, title, loading }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    setError(null);
    setCameraReady(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraReady(true);
      }
    } catch (err: any) {
      console.error('Error accessing camera:', err);
      setError(
        'Could not access camera. Please make sure camera permission is granted and no other application is using it.'
      );
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const handleCapture = () => {
    if (!videoRef.current || !cameraReady) return;

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Mirror the canvas context since the front camera preview is typically mirrored
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Reset translation and scale
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        onCapture(dataUrl);
      }
    } catch (err) {
      console.error('Error capturing image:', err);
      setError('Failed to capture photo from video stream.');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      <div className="space-y-4">
        {error ? (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <div className="text-sm">
              <p>{error}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 text-xs"
                onClick={startCamera}
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1" /> Try Again
              </Button>
            </div>
          </div>
        ) : (
          <div className="relative overflow-hidden bg-warm-900 rounded-2xl aspect-[4/3] shadow-inner border-2 border-warm-200 flex items-center justify-center">
            {/* Mirror preview for front camera feel */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
            
            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-warm-900 text-white gap-3">
                <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-warm-300">Initializing camera...</p>
              </div>
            )}

            {cameraReady && (
              <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/80 backdrop-blur-sm text-white text-xs font-semibold animate-pulse shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                Camera Live
              </div>
            )}
          </div>
        )}

        <ModalFooter className="flex justify-between items-center sm:justify-between w-full">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleCapture}
            disabled={!cameraReady || loading}
            loading={loading}
            className="flex items-center gap-2"
          >
            <Camera className="w-4 h-4" />
            Take Photo & Submit
          </Button>
        </ModalFooter>
      </div>
    </Modal>
  );
}
