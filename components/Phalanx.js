import { useEffect, useRef } from "react";
import { createMarch, OPENING_MS } from "../lib/march";

export default function Phalanx({ paused, night, travel, shore, braced, opening, onReady }) {
  const ref = useRef(null);
  const motion = useRef(null);
  const order = useRef({ braced, age: Infinity });
  const nightAge = useRef(Infinity);
  const sunrise = useRef(opening);

  useEffect(() => {
    nightAge.current = night && !paused ? 0 : Infinity;
  }, [night, paused]);

  // Changing the opening phase must not restart the running stride clock.
  useEffect(() => { sunrise.current = opening; }, [opening]);

  useEffect(() => {
    const canvas = ref.current;
    const foreground = shore.current;
    const visible = new Set();
    const infantry = new Image();
    const rider = new Image();
    let frame, last, march, elapsed = 0, stopped = true;
    const pointer = { x: 0, y: 0 };
    let hovering = false;

    function aim(event) {
      if (!event.isPrimary || stopped) return;
      const bounds = canvas.getBoundingClientRect();
      pointer.x = (event.clientX - bounds.left) / bounds.width;
      pointer.y = (event.clientY - bounds.top) / bounds.height;
      hovering = true;
    }

    function release() { hovering = false; }
    function lift(event) { if (event.pointerType !== "mouse") release(); }

    function progress(now) {
      if (sunrise.current === null || stopped) return 1;
      if (sunrise.current === "waiting") return 0;
      return Math.min(1, Math.max(0, (now - sunrise.current) / OPENING_MS));
    }

    function paint(now, dt) {
      travel.current = march.draw(elapsed, nightAge.current, hovering ? pointer : null, dt, order.current, progress(now), visible);
    }

    function resize() {
      if (!march) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const shoreHeight = foreground.clientHeight;
      if (!width || !height) return;
      release();
      const scale = Math.min(2, 3200 / width);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      foreground.width = canvas.width;
      foreground.height = Math.round(shoreHeight * scale);
      paint(performance.now(), 0);
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = now - last;
      // Follow the display during the entrance and spear turns.
      if (sunrise.current === "waiting") {
        last = now;
        return;
      }
      if (sunrise.current === null && !march.moving && dt < 1000 / 30 - 1) return;
      last = now;
      const step = Math.min(dt, 75) / 1000;
      elapsed += step;
      nightAge.current += step;
      order.current.age += step;
      paint(now, step);
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (!march) return;
      if (stopped || !visible.size || document.hidden) {
        release();
        paint(performance.now(), 0);
        return;
      }
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    motion.current = pause => {
      stopped = pause;
      sync();
    };
    // Keep the same stride clock running while either part of the beach is visible.
    const viewport = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      if (!visible.has(canvas)) release();
      sync();
    }, { rootMargin: "-60px 0px -1px" });
    // Resize both backing stores after the two sections finish reflowing.
    let resizeFrame;
    const size = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(resize);
    });
    infantry.onload = rider.onload = () => {
      if (march || ![infantry, rider].every(asset => asset.complete && asset.naturalWidth)) return;
      march = createMarch(canvas, infantry, rider, foreground);
      if (!march) return onReady(false);
      resize();
      canvas.classList.add("ready");
      onReady(true);
      sync();
    };
    infantry.onerror = rider.onerror = () => onReady(false);
    infantry.src = "/assets/images/phalangite.webp";
    rider.src = "/assets/images/cavalry.webp";
    size.observe(canvas);
    viewport.observe(canvas);
    viewport.observe(foreground);
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    for (const type of ["pointerenter", "pointermove", "pointerdown"]) {
      canvas.addEventListener(type, aim, options);
    }
    canvas.addEventListener("pointerup", lift, options);
    canvas.addEventListener("pointercancel", release, options);
    canvas.addEventListener("pointerleave", release, options);
    window.addEventListener("blur", release, options);
    window.addEventListener("scroll", release, options);
    document.addEventListener("visibilitychange", sync, options);
    return () => {
      infantry.onload = rider.onload = infantry.onerror = rider.onerror = null;
      listeners.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizeFrame);
      viewport.disconnect();
      size.disconnect();
    };
  }, [travel, shore, onReady]);

  useEffect(() => {
    if (order.current.braced !== braced || paused) {
      order.current = { braced, age: paused ? Infinity : 0 };
    }
    motion.current(paused);
  }, [paused, braced]);

  return (
    <div className="beach" aria-hidden="true">
      <canvas ref={ref} className="phalanx" />
    </div>
  );
}
