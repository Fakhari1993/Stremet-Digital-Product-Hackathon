import { useCallback, useId, useRef, useState } from "react";

type Props = {
  onImageReady: (img: HTMLImageElement, dataUrl: string | null) => void;
  disabled?: boolean;
};

function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image"));
    };
    img.src = url;
  });
}

function downscaleDataUrl(
  img: HTMLImageElement,
  maxEdge: number,
  type = "image/jpeg",
  quality = 0.82,
): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(img, 0, 0, cw, ch);
  return canvas.toDataURL(type, quality);
}

export function CapturePanel({ onImageReady, disabled }: Props) {
  const inputId = useId();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Camera unavailable";
      setCameraError(msg);
    }
  }, []);

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const img = new Image();
    img.onload = () => {
      const thumb = downscaleDataUrl(img, 640);
      onImageReady(img, thumb || null);
    };
    img.src = canvas.toDataURL("image/jpeg", 0.92);
  }, [onImageReady]);

  const onFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !file.type.startsWith("image/")) return;
      const img = await fileToImage(file);
      const thumb = downscaleDataUrl(img, 640);
      onImageReady(img, thumb || null);
    },
    [onImageReady],
  );

  return (
    <section className="card capture-panel">
      <h2>1. Capture material</h2>
      <p className="muted">
        Photograph incoming raw stock or upload an image. Vision runs locally in your browser.
      </p>
      <div className="capture-actions">
        <label className="btn secondary" htmlFor={inputId}>
          Upload image
        </label>
        <input
          id={inputId}
          type="file"
          accept="image/*"
          hidden
          disabled={disabled}
          onChange={onFile}
        />
        {!cameraOn ? (
          <button type="button" className="btn" disabled={disabled} onClick={startCamera}>
            Use camera
          </button>
        ) : (
          <>
            <button type="button" className="btn secondary" onClick={captureFrame} disabled={disabled}>
              Capture frame
            </button>
            <button type="button" className="btn ghost" onClick={stopCamera}>
              Stop camera
            </button>
          </>
        )}
      </div>
      {cameraError && <p className="error-text">{cameraError}</p>}
      <div className={`video-wrap ${cameraOn ? "on" : ""}`}>
        <video ref={videoRef} playsInline muted className="camera-preview" />
      </div>
    </section>
  );
}
