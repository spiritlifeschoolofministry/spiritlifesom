import { useEffect, useRef, useState } from "react";
import { Loader2, Play, Video } from "lucide-react";

interface Props {
  video: boolean;
  audio: boolean;
}

const TEST_SECONDS = 5;

/**
 * Live camera preview, microphone level and a short record-and-play-back test,
 * shown in the lobby once permission has been granted. The student sees and
 * hears exactly what the proctor will capture, before the clock is running.
 *
 * The stream is stopped on unmount so it never fights the exam's own proctors
 * for the device.
 */
export default function DeviceTest({ video, audio }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [clipUrl, setClipUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let ctx: AudioContext | null = null;
    let meter: ReturnType<typeof setInterval> | undefined;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: video ? { width: 320, height: 240, facingMode: "user" } : false,
          audio,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (video && videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (audio && Ctx) {
          ctx = new Ctx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          ctx.createMediaStreamSource(stream).connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          meter = setInterval(() => {
            analyser.getByteTimeDomainData(buf);
            let peak = 0;
            for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
            setLevel(Math.min(1, peak / 90));
          }, 120);
        }
      } catch (e) {
        setError((e as Error)?.message || "Could not open the camera or microphone for the test.");
      }
    })();
    return () => {
      cancelled = true;
      if (meter) clearInterval(meter);
      ctx?.close().catch(() => {});
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [video, audio]);

  useEffect(() => () => { if (clipUrl) URL.revokeObjectURL(clipUrl); }, [clipUrl]);

  const recordTest = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record a test clip.");
      return;
    }
    const chunks: Blob[] = [];
    let rec: MediaRecorder;
    try { rec = new MediaRecorder(stream); } catch (e) { setError((e as Error).message); return; }
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      setRecording(false);
      if (clipUrl) URL.revokeObjectURL(clipUrl);
      setClipUrl(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })));
    };
    setRecording(true);
    rec.start();
    setTimeout(() => { if (rec.state === "recording") rec.stop(); }, TEST_SECONDS * 1000);
  };

  if (error) return <p className="text-xs text-[#FDBA9A]">{error}</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start gap-3">
        {video && (
          <video ref={videoRef} muted playsInline aria-label="Your camera preview" className="aspect-[4/3] w-40 rounded-xl bg-black object-cover" />
        )}
        {audio && (
          <div className="min-w-[140px] flex-1 space-y-1">
            <p className="text-xs text-[#CFC9DE]">Microphone level: speak to see it move</p>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#3A3254]" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)} aria-label="Microphone level">
              <div className="h-full bg-[#157F5B] transition-[width] duration-100" style={{ width: `${Math.round(level * 100)}%` }} />
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={recordTest}
          disabled={recording}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#3A3254] px-4 text-sm font-bold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD] disabled:opacity-60"
        >
          {recording ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Video className="h-4 w-4" aria-hidden="true" />}
          {recording ? `Recording ${TEST_SECONDS}s…` : clipUrl ? "Record again" : `Record a ${TEST_SECONDS}s test`}
        </button>
        {clipUrl && (
          <span className="inline-flex items-center gap-1 text-xs text-[#CFC9DE]"><Play className="h-3.5 w-3.5" aria-hidden="true" /> Play it back below</span>
        )}
      </div>
      {clipUrl && (video
        ? <video src={clipUrl} controls playsInline className="aspect-[4/3] w-56 rounded-xl bg-black" />
        : <audio src={clipUrl} controls className="w-full" />)}
    </div>
  );
}
