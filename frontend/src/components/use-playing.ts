"use client";
import { useEffect, useRef, useState } from "react";

/** Tells a demo whether it should animate: on screen, tab visible, motion allowed. */
export function usePlaying<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    if (ref.current) io.observe(ref.current);
    return () => { mq.removeEventListener("change", onChange); io.disconnect(); };
  }, []);

  return { ref, playing: inView && !reduced, reduced };
}