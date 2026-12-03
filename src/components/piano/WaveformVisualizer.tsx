import { useEffect, useRef } from "react";
import { pianoEngine } from "../../audio/pianoEngine";

interface WaveformVisualizerProps {
  activeCount: number;
  className?: string;
}

const HISTORY_LENGTH = 260; // ~4.3 seconds of scrolling waveform history at 60fps

export function WaveformVisualizer({
  activeCount,
  className = "",
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const historyRef = useRef<Float32Array>(new Float32Array(HISTORY_LENGTH));
  const lastSampleTimeRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const dataArray = new Uint8Array(256);

    const draw = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      if (
        width > 0 &&
        height > 0 &&
        (canvas.width !== Math.floor(width * dpr) ||
          canvas.height !== Math.floor(height * dpr))
      ) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      // Sample audio amplitude at ~45Hz so the window covers ~5.5 seconds smoothly
      if (now - lastSampleTimeRef.current >= 22) {
        lastSampleTimeRef.current = now;
        const analyser = pianoEngine.getAnalyser();
        let peak = 0;
        let rmsSum = 0;

        if (analyser) {
          analyser.getByteTimeDomainData(dataArray);
          for (let i = 0; i < dataArray.length; i++) {
            const sample = (dataArray[i] - 128) / 128;
            const abs = Math.abs(sample);
            if (abs > peak) peak = abs;
            rmsSum += sample * sample;
          }
        }

        const rms = Math.sqrt(rmsSum / dataArray.length);
        const combined = Math.min(1, peak * 0.75 + rms * 1.15);

        const hist = historyRef.current;
        hist.copyWithin(0, 1);
        hist[HISTORY_LENGTH - 1] = combined;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const isDark = document.documentElement.classList.contains("dark");
      const strokeColor = isDark ? "#f5f5f5" : "#171717";
      const fillColor = isDark
        ? "rgba(245, 245, 245, 0.16)"
        : "rgba(23, 23, 23, 0.12)";
      const baselineColor = isDark ? "#262626" : "#e5e5e5";

      const midY = height / 2;

      // Center hairline baseline
      ctx.beginPath();
      ctx.strokeStyle = baselineColor;
      ctx.lineWidth = 1;
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      const hist = historyRef.current;
      const stepX = width / (HISTORY_LENGTH - 1);
      const maxAmp = height * 0.44;

      // Filled symmetric envelope ribbon over the full ~5.5s history window
      ctx.beginPath();
      for (let i = 0; i < HISTORY_LENGTH; i++) {
        const x = i * stepX;
        const amp = hist[i] * maxAmp;
        const y = midY - amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = HISTORY_LENGTH - 1; i >= 0; i--) {
        const x = i * stepX;
        const amp = hist[i] * maxAmp;
        ctx.lineTo(x, midY + amp);
      }
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      // Top and bottom crisp silhouette strokes
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.25;

      ctx.beginPath();
      for (let i = 0; i < HISTORY_LENGTH; i++) {
        const x = i * stepX;
        const y = midY - hist[i] * maxAmp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < HISTORY_LENGTH; i++) {
        const x = i * stepX;
        const y = midY + hist[i] * maxAmp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [activeCount]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Rolling audio output waveform over time"
      className={`w-full h-12 block ${className}`}
    />
  );
}
