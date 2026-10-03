import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { ArrowsClockwise, Camera } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";

export type CameraCaptureLabels = {
  notAvailable?: string;
  accessDenied?: string;
  openFailed?: string;
  notReady?: string;
  starting?: string;
  takePhoto?: string;
};

function useDefaultLabels(): Required<CameraCaptureLabels> {
  const { t } = useTranslation("common");
  return {
    notAvailable: t("ui.camera.notAvailable"),
    accessDenied: t("ui.camera.accessDenied"),
    openFailed: t("ui.camera.openFailed"),
    notReady: t("ui.camera.notReady"),
    starting: t("ui.camera.starting"),
    takePhoto: t("ui.camera.takePhoto"),
  };
}

export type CameraCaptureProps = {
  onCapture: (blob: Blob, previewUrl: string) => void;
  onError: (message: string) => void;
  /** `user` = kamera depan (selfie, absensi); `environment` = kamera belakang (bukti barang, dokumen). */
  facingMode?: "user" | "environment";
  /** Bingkai oval panduan wajah. Default menyala untuk kamera depan. */
  faceGuide?: boolean;
  className?: string;
  labels?: CameraCaptureLabels;
};

/** Live camera preview + shutter. Resizes to ≤960px wide JPEG. Requires HTTPS (or localhost). */
export function CameraCapture({
  onCapture,
  onError,
  facingMode = "user",
  faceGuide = facingMode === "user",
  className,
  labels,
}: CameraCaptureProps) {
  const l = { ...useDefaultLabels(), ...labels };
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [starting, setStarting] = useState(true);
  const mirrored = facingMode === "user";

  useEffect(() => {
    let active = true;
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        onError(l.notAvailable);
        setStarting(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 720 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (error) {
        const denied =
          error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError");
        onError(denied ? l.accessDenied : l.openFailed);
      } finally {
        if (active) setStarting(false);
      }
    };
    void start();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the camera changes
  }, [facingMode]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      onError(l.notReady);
      return;
    }
    const scale = Math.min(1, 960 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) return;
    if (mirrored) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        onCapture(blob, URL.createObjectURL(blob));
      },
      "image/jpeg",
      0.82,
    );
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className="relative aspect-[3/4] max-h-[58vh] overflow-hidden rounded-[var(--radius-card)] bg-foreground/90">
        <video ref={videoRef} muted playsInline className={cn("size-full object-cover", mirrored && "scale-x-[-1]")} />
        {faceGuide ? (
          <div className="pointer-events-none absolute inset-[12%] rounded-[45%] border-2 border-white/70" />
        ) : null}
        {starting ? (
          <div className="absolute inset-0 grid place-items-center text-sm text-white">
            <span>
              <ArrowsClockwise className="mr-2 inline size-4 animate-spin" /> {l.starting}
            </span>
          </div>
        ) : null}
      </div>
      <Button className="h-12 w-full" disabled={starting} onClick={capture}>
        <Camera className="size-5" /> {l.takePhoto}
      </Button>
    </div>
  );
}
