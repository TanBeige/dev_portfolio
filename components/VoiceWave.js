import { memo, useEffect, useRef } from "react";

const SoundField = memo(function SoundField() {
  return (
    <svg className="signal-shield" viewBox="0 0 600 320" fill="none">
      <defs>
        <linearGradient id="bronze" x2=".3" y2="1">
          <stop stopColor="#fff1bc" />
          <stop offset=".4" stopColor="#edba70" />
          <stop offset="1" stopColor="#a76e36" />
        </linearGradient>
        <radialGradient id="patina" cx=".37" cy=".2" r=".8">
          <stop stopColor="#276481" />
          <stop offset=".67" stopColor="#0a385a" />
          <stop offset="1" stopColor="#032341" />
        </radialGradient>
        <path id="key-turn" d="M-9.65 -98v-6h14v8h-4v-4h-5v8h14.3v-6" />
        <g id="shield-ray">
          <path d="M0 -81L8 -23L0 -17L-8 -23Z" fill="#fdcf85" />
          <path d="M0 -81L8 -23L0 -17Z" fill="#bc823f" />
          <path d="M0 -81L-1 -25L-8 -23Z" fill="#ffedbb" />
        </g>
      </defs>
      <g stroke="currentColor" strokeWidth=".85">
        <path d="M109 183A194 153 0 0 1 491 183" strokeDasharray="1 5" opacity=".56" />
        <path d="M145 185a155 155 0 1 1 310 0" opacity=".3" />
        <path d="M300 7V306" strokeDasharray="2 5" opacity=".35" />
        <path d="M0 188H600" opacity=".36" />
        {Array.from({ length: 91 }, (_, i) => (
          <path key={i} d={"M300 26v-" + (i % 5 ? 3 : 8)} transform={"rotate(" + (i * 2 - 90) + " 300 185)"} opacity={i % 5 ? ".3" : ".68"} />
        ))}
      </g>
      {/* The same eight-pointed device appears on the sails and on the buried shield. */}
      <g className="signal-echo" transform="translate(300 150)">
        <circle r="110" fill="url(#patina)" stroke="url(#bronze)" strokeWidth="3.5" />
        <g stroke="url(#bronze)">
          <circle r="106" strokeWidth="1.5" />
          <circle r="90" strokeWidth="1.5" />
          <circle r="87" strokeDasharray="1 3.02" strokeWidth="2" />
          <circle r="84" />
        </g>
        {Array.from({ length: 32 }, (_, i) => (
          <use key={i} href="#key-turn" transform={`rotate(${i * 11.25})`} stroke="#ffda90" strokeWidth="1.7" />
        ))}
        <g stroke="#b3e9ef" opacity=".24" strokeWidth=".7">
          {Array.from({ length: 12 }, (_, i) => <circle key={i} r={18 + 5.5 * i} />)}
        </g>
        {Array.from({ length: 8 }, (_, i) => <use key={i} href="#shield-ray" transform={`rotate(${i * 45})`} />)}
        <circle r="14" stroke="#ffda90" strokeWidth="1.5" />
        <circle r="11" fill="url(#bronze)" />
      </g>
      <g fill="var(--highlight)">
        <circle cx="4" cy="188" r="3" /><circle cx="596" cy="188" r="3" />
        <circle cx="145" cy="185" r="2.5" /><circle cx="455" cy="185" r="2.5" />
      </g>
    </svg>
  );
});

// Parallel lines twist around a shared wave. While recording, each new
// microphone level travels outward from the center to both ends of the wave.
function drawSea(ctx, phase, levels, mix) {
  const sin = Math.sin;
  for (let strand = 0; strand < 46; strand++) {
    const z = strand / 45;
    ctx.beginPath();
    ctx.strokeStyle = strand < 15 ? "#427fd9" : strand < 32 ? "#4bd6ea" : "#c5f7f7";
    ctx.globalAlpha = (1 - mix) * (.5 + z * .47);
    ctx.lineWidth = .95 + z * .3;
    for (let x = 0; x <= 600; x += 3) {
      const t = x / 600;
      const envelope = sin(Math.PI * t);
      const swing = (1 - .26 * Math.cos(12 * t + phase)) * envelope;
      const roll = sin(12.7 * t + z * 3.8 + phase + .45 * sin(t * 18 - phase));
      const ripple = sin(22 * t - z * 1.8 - phase * 1.3);
      const height = 52 * roll + 22 * ripple + 36 * (z - .5);
      const amplitude = levels ? .32 + 1.25 * levels[Math.abs(x - 300) / 3] : 1;
      const y = 188 + (height * swing * amplitude + 12 * envelope) * (1 - mix) - mix * 28;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export default function VoiceWave({ analyser, compact, processing, paused, peaks, player, duration }) {
  const canvas = useRef(null);
  const phase = useRef(0);
  const morph = useRef(compact ? 1 : 0);

  useEffect(() => {
    const el = canvas.current;
    const playback = player.current;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const levels = analyser && !paused && new Float32Array(101);
    const audio = levels && new Float32Array(analyser.fftSize);
    let frame, last, visible;
    let width = el.clientWidth;
    const target = Number(compact);
    function draw(now) {
      if (!visible || !width) return;
      if (last && now - last < 30) {
        frame = requestAnimationFrame(draw);
        return;
      }
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      if (!paused) phase.current += dt * (processing ? .0023 : .00043);
      const step = dt / 540;
      morph.current = paused ? target : morph.current + Math.max(-step, Math.min(step, target - morph.current));
      const mix = 1 - Math.pow(1 - morph.current, 3);
      ctx.clearRect(0, 0, 600, 320);
      if (levels && !paused) {
        analyser.getFloatTimeDomainData(audio);
        let peak = 0;
        for (let i = 0; i < audio.length; i++) peak = Math.max(peak, Math.abs(audio[i]));
        levels.copyWithin(1, 0);
        levels[0] = .62 * levels[1] + .38 * Math.min(1, peak * 7);
      }
      if (mix < 1) drawSea(ctx, phase.current, levels, mix);
      if (mix > 0 && peaks) {
        const unit = 600 / width;
        const start = 60 * unit;
        const length = 600 - 160 * unit;
        const progress = Math.min(1, playback.currentTime / duration);
        ctx.globalAlpha = mix;
        for (let i = 0; i < peaks.length; i++) {
          const fraction = i / peaks.length;
          const h = (3 + Math.sqrt(peaks[i]) * 39) * unit * mix;
          ctx.fillStyle = fraction <= progress ? "#90e3f4" : "#6685a5";
          ctx.fillRect(start + length * fraction, 160 - h / 2, length / peaks.length * .62, h);
        }
        ctx.fillStyle = "#ffd38a";
        ctx.fillRect(start + length * progress, 160 - 24 * unit, unit * 2, 48 * unit);
        ctx.globalAlpha = 1;
      }
      if ((!paused && (!compact || !playback.paused)) || morph.current !== target) frame = requestAnimationFrame(draw);
    }
    function paint() {
      cancelAnimationFrame(frame);
      last = null;
      frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(() => {
      width = el.clientWidth;
      el.width = Math.round(width * Math.min(2, window.devicePixelRatio));
      el.height = Math.round(el.width * 320 / 600);
      ctx.setTransform(el.width / 600, 0, 0, el.height / 320, 0, 0);
      paint();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      paint();
    });
    resize.observe(el);
    observer.observe(el);
    playback.addEventListener("timeupdate", paint);
    playback.addEventListener("play", paint);
    return () => {
      playback.removeEventListener("timeupdate", paint);
      playback.removeEventListener("play", paint);
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
    };
  }, [analyser, compact, paused, peaks, processing, player, duration]);

  return (
    <div className="note-art" aria-hidden="true">
      <SoundField />
      <canvas ref={canvas} width="1200" height="640" />
    </div>
  );
}
