import { useState, useEffect, useRef, useCallback } from "react";

const STORAGE_KEY = "color-studio-v2";

function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = n => { const k = (n + h / 30) % 12; const c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1); return Math.round(255 * Math.max(0, Math.min(1, c))).toString(16).padStart(2, "0"); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
function hexToHsl(hex) {
  let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); switch (max) { case r: h = ((g - b) / d + (g < b ? 6 : 0)) * 60; break; case g: h = ((b - r) / d + 2) * 60; break; case b: h = ((r - g) / d + 4) * 60; break; } }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
function hexToRgb(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
function luminance(hex) { const [r, g, b] = hexToRgb(hex).map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function contrastOn(hex) { return luminance(hex) > 0.35 ? "#111" : "#fff"; }

function generateHarmony(hue, sat, lit, type) {
  const h = (o) => (hue + o + 360) % 360;
  switch (type) {
    case "complementary": return [hslToHex(hue, sat, lit), hslToHex(h(180), sat, lit)];
    case "analogous": return [hslToHex(h(-30), sat, lit), hslToHex(hue, sat, lit), hslToHex(h(30), sat, lit)];
    case "triadic": return [hslToHex(hue, sat, lit), hslToHex(h(120), sat, lit), hslToHex(h(240), sat, lit)];
    case "split-complementary": return [hslToHex(hue, sat, lit), hslToHex(h(150), sat, lit), hslToHex(h(210), sat, lit)];
    case "tetradic": return [hslToHex(hue, sat, lit), hslToHex(h(90), sat, lit), hslToHex(h(180), sat, lit), hslToHex(h(270), sat, lit)];
    case "monochromatic": return [hslToHex(hue, sat, Math.max(15, lit - 30)), hslToHex(hue, sat, Math.max(15, lit - 15)), hslToHex(hue, sat, lit), hslToHex(hue, sat, Math.min(90, lit + 15)), hslToHex(hue, sat, Math.min(90, lit + 25))];
    default: return [hslToHex(hue, sat, lit)];
  }
}
const HARMONIES = ["complementary", "analogous", "triadic", "split-complementary", "tetradic", "monochromatic"];

function CopyBtn({ text, label }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
      style={{ background: "none", border: "1px solid var(--border)", color: copied ? "var(--primary)" : "var(--muted-foreground)", padding: "2px 8px", borderRadius: 0, cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace", transition: "all .15s", whiteSpace: "nowrap" }}>
      {copied ? "✓" : (label || "copy")}
    </button>
  );
}

function ColorWheel({ hue, sat, lit, onChangeHue, onChangeSat, onChangeLit, size = 210 }) {
  const canvasRef = useRef(null);
  const center = size / 2;
  const outerR = size / 2 - 4;
  const innerR = outerR - 28;
  const triR = innerR - 8;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr; canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);
    for (let a = 0; a < 360; a += 0.5) {
      const rad = (a - 90) * Math.PI / 180;
      ctx.beginPath(); ctx.arc(center, center, (outerR + innerR) / 2, rad, rad + 0.015);
      ctx.lineWidth = outerR - innerR; ctx.strokeStyle = hslToHex(a, 100, 50); ctx.stroke();
    }
    const hRad = (hue - 90) * Math.PI / 180;
    const p1 = { x: center + triR * Math.cos(hRad), y: center + triR * Math.sin(hRad) };
    const p2 = { x: center + triR * Math.cos(hRad + 2.094), y: center + triR * Math.sin(hRad + 2.094) };
    const p3 = { x: center + triR * Math.cos(hRad + 4.189), y: center + triR * Math.sin(hRad + 4.189) };
    ctx.save();
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath(); ctx.clip();
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps - i; j++) {
        const k = steps - i - j;
        const x = (p1.x * i + p2.x * j + p3.x * k) / steps;
        const y = (p1.y * i + p2.y * j + p3.y * k) / steps;
        const s2 = i / steps * 100;
        const l2 = (1 - i / steps) * (j / (j + k || 1)) * 50 + (k / steps) * 100;
        ctx.fillStyle = hslToHex(hue, Math.min(100, s2 * 1.5), Math.max(0, Math.min(100, l2)));
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath();
    ctx.strokeStyle = "#555"; ctx.lineWidth = 1; ctx.stroke();
    const hInd = (hue - 90) * Math.PI / 180;
    const hx = center + (outerR + innerR) / 2 * Math.cos(hInd);
    const hy = center + (outerR + innerR) / 2 * Math.sin(hInd);
    ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fillStyle = hslToHex(hue, 100, 50); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();
  }, [hue, sat, lit, size]);

  const handleMouse = (e, isRing) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - center, y = e.clientY - rect.top - center;
    const dist = Math.sqrt(x * x + y * y);
    let angle = Math.atan2(y, x) * 180 / Math.PI + 90;
    if (angle < 0) angle += 360;
    if (isRing) { onChangeHue(Math.round(angle) % 360); } else {
      onChangeSat(Math.round(Math.max(0, Math.min(100, (dist / triR) * 100))));
      onChangeLit(Math.round(Math.max(5, Math.min(95, 50 + (angle > 180 ? 1 : -1) * (dist / triR) * 30))));
    }
  };
  const onDown = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - center, y = e.clientY - rect.top - center;
    const isRing = Math.sqrt(x * x + y * y) > innerR;
    handleMouse(e, isRing);
    const move = (ev) => handleMouse(ev, isRing);
    const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
  };
  return <canvas ref={canvasRef} style={{ width: size, height: size, cursor: "crosshair", display: "block" }} onMouseDown={onDown} />;
}

function Slider({ grad, value, max, onChange, label }) {
  const ref = useRef(null);
  const handleMove = (e) => { const rect = ref.current.getBoundingClientRect(); onChange(Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * max)); };
  const onDown = (e) => {
    handleMove(e);
    const move = (ev) => handleMove(ev);
    const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
  };
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
        <span style={{ fontSize: 10, color: "var(--muted-foreground)", letterSpacing: 2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace" }}>{label}</span>
        <span style={{ fontSize: 11, color: "var(--foreground)", fontFamily: "'DM Mono', monospace", opacity: .7 }}>{value}</span>
      </div>
      <div ref={ref} onMouseDown={onDown} style={{ position: "relative", height: 22, borderRadius: 0, background: `linear-gradient(to right, ${grad})`, cursor: "crosshair" }}>
        <div style={{ position: "absolute", top: -3, left: `${(value / max) * 100}%`, transform: "translateX(-50%)", width: 10, height: 28, borderRadius: 0, background: "var(--foreground)", boxShadow: "0 2px 8px rgba(0,0,0,.4)", pointerEvents: "none" }} />
      </div>
    </div>
  );
}

function GradientBuilder({ palette, onAddToPalette }) {
  const [stops, setStops] = useState([{ color: "#6366f1", pos: 0 }, { color: "#a5b4fc", pos: 100 }]);
  const [angle, setAngle] = useState(90);
  const [gradType, setGradType] = useState("linear");
  const [activeStop, setActiveStop] = useState(0);
  const [hexInput, setHexInput] = useState("");
  const barRef = useRef(null);

  const gradStr = gradType === "linear"
    ? `linear-gradient(${angle}deg, ${stops.map(s => `${s.color} ${s.pos}%`).join(", ")})`
    : `radial-gradient(circle, ${stops.map(s => `${s.color} ${s.pos}%`).join(", ")})`;
  const cssStr = `background: ${gradStr};`;

  const updateStopColor = (hex) => { const n = [...stops]; n[activeStop] = { ...n[activeStop], color: hex }; setStops(n); };
  const removeStop = (i) => { if (stops.length <= 2) return; setStops(stops.filter((_, idx) => idx !== i)); setActiveStop(Math.min(activeStop, stops.length - 2)); };
  const addStop = () => {
    const mid = stops.length >= 2 ? Math.round((stops[stops.length - 2].pos + stops[stops.length - 1].pos) / 2) : 50;
    const mc = stops.length >= 2 ? hslToHex(
      (hexToHsl(stops[stops.length - 2].color)[0] + hexToHsl(stops[stops.length - 1].color)[0]) / 2,
      (hexToHsl(stops[stops.length - 2].color)[1] + hexToHsl(stops[stops.length - 1].color)[1]) / 2,
      (hexToHsl(stops[stops.length - 2].color)[2] + hexToHsl(stops[stops.length - 1].color)[2]) / 2
    ) : "#888888";
    const n = [...stops, { color: mc, pos: mid }].sort((a, b) => a.pos - b.pos);
    setStops(n); setActiveStop(n.length - 1);
  };
  const handleBarDrag = (e, idx) => {
    const move = (ev) => { const rect = barRef.current.getBoundingClientRect(); const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)); const n = [...stops]; n[idx] = { ...n[idx], pos: Math.round(x * 100) }; setStops(n.sort((a, b) => a.pos - b.pos)); };
    move(e);
    const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
  };

  return (
    <div>
      <div style={{ height: 120, borderRadius: 0, background: gradStr, marginBottom: 16, position: "relative", border: "1px solid var(--border)" }}>
        <div style={{ position: "absolute", bottom: 8, right: 10, display: "flex", gap: 6 }}><CopyBtn text={cssStr} label="CSS" /></div>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14, alignItems: "center" }}>
        {["linear", "radial"].map(t => (
          <button key={t} onClick={() => setGradType(t)} style={{
            background: gradType === t ? "var(--accent)" : "transparent", border: "1px solid var(--border)", color: gradType === t ? "var(--accent-foreground)" : "var(--muted-foreground)",
            padding: "5px 14px", borderRadius: 0, cursor: "pointer", fontSize: 11, fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: 1
          }}>{t}</button>
        ))}
        {gradType === "linear" && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" }}>
            <span style={{ fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace" }}>ANGLE</span>
            <input type="range" min={0} max={360} value={angle} onChange={e => setAngle(+e.target.value)} style={{ width: 80 }} />
            <span style={{ fontSize: 11, color: "var(--foreground)", fontFamily: "'DM Mono', monospace", width: 32, opacity: .6 }}>{angle}°</span>
          </div>
        )}
      </div>
      <div ref={barRef} style={{ position: "relative", height: 24, borderRadius: 0, background: `linear-gradient(90deg, ${stops.map(s => `${s.color} ${s.pos}%`).join(", ")})`, marginBottom: 8, cursor: "pointer", border: "1px solid var(--border)" }}
        onClick={(e) => { if (e.target !== barRef.current) return; const rect = barRef.current.getBoundingClientRect(); const pos = Math.round(((e.clientX - rect.left) / rect.width) * 100); const ns = [...stops, { color: "#888", pos }].sort((a, b) => a.pos - b.pos); setStops(ns); setActiveStop(ns.findIndex(s => s.pos === pos)); }}>
        {stops.map((s, i) => (
          <div key={i} onMouseDown={(e) => { e.stopPropagation(); setActiveStop(i); handleBarDrag(e, i); }} onClick={(e) => { e.stopPropagation(); setActiveStop(i); }}
            style={{ position: "absolute", top: -4, left: `${s.pos}%`, transform: "translateX(-50%)", width: 12, height: 32, borderRadius: 0, background: s.color, border: activeStop === i ? "2px solid var(--foreground)" : "1px solid var(--border)", cursor: "grab", zIndex: activeStop === i ? 2 : 1, transition: "border .1s" }} />
        ))}
      </div>
      <div style={{ fontSize: 9, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace", marginBottom: 14, textAlign: "center", opacity: .5 }}>click bar to add · drag to move</div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
        <div style={{ width: 28, height: 28, background: stops[activeStop]?.color, border: "1px solid var(--border)", flexShrink: 0 }} />
        <input value={hexInput || stops[activeStop]?.color || ""}
          onChange={e => { setHexInput(e.target.value); let v = e.target.value.trim(); if (!v.startsWith("#")) v = "#" + v; if (/^#[0-9a-fA-F]{6}$/.test(v)) updateStopColor(v); }}
          onFocus={() => setHexInput(stops[activeStop]?.color || "")} onBlur={() => setHexInput("")}
          className="input-field" style={{ width: 90 }} />
        <span style={{ fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace" }}>pos: {stops[activeStop]?.pos}%</span>
        {stops.length > 2 && <button onClick={() => removeStop(activeStop)} style={{ background: "none", border: "1px solid oklch(0.577 0.245 27.325 / 30%)", color: "var(--destructive)", padding: "4px 10px", borderRadius: 0, cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace", marginLeft: "auto" }}>Remove</button>}
      </div>
      {palette.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <span style={{ fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace", letterSpacing: 1.5, display: "block", marginBottom: 6 }}>FROM PALETTE</span>
          <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
            {palette.map((c, i) => <div key={i} onClick={() => updateStopColor(c)} style={{ width: 24, height: 24, background: c, cursor: "pointer", border: "1px solid var(--border)", transition: "transform .1s" }} onMouseEnter={e => e.target.style.transform = "scale(1.12)"} onMouseLeave={e => e.target.style.transform = "scale(1)"} />)}
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={addStop} className="btn-secondary" style={{ flex: 1 }}>+ Add Stop</button>
        <button onClick={() => stops.forEach(s => onAddToPalette(s.color))} className="btn-primary" style={{ flex: 1 }}>Send to Palette</button>
      </div>
    </div>
  );
}

export default function ColorStudio() {
  const [dark, setDark] = useState(true);
  const [hue, setHue] = useState(210);
  const [sat, setSat] = useState(70);
  const [lit, setLit] = useState(55);
  const [hexInput, setHexInput] = useState("");
  const [palette, setPalette] = useState([]);
  const [themes, setThemes] = useState([]);
  const [themeName, setThemeName] = useState("");
  const [activeTheme, setActiveTheme] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("wheel");
  const [harmony, setHarmony] = useState("complementary");

  const currentHex = hslToHex(hue, sat, lit);
  const [r, g, b] = hexToRgb(currentHex);
  const harmonyColors = generateHarmony(hue, sat, lit, harmony);
  const hueGrad = Array.from({ length: 37 }, (_, i) => hslToHex(i * 10, sat, lit)).join(",");
  const satGrad = `${hslToHex(hue, 0, lit)}, ${hslToHex(hue, 100, lit)}`;
  const litGrad = `${hslToHex(hue, sat, 0)}, ${hslToHex(hue, sat, 50)}, ${hslToHex(hue, sat, 100)}`;

  useEffect(() => {
    (async () => {
      try { const res = await window.storage.get(STORAGE_KEY); if (res?.value) { const d = JSON.parse(res.value); if (d.palette) setPalette(d.palette); if (d.themes) setThemes(d.themes); if (d.dark !== undefined) setDark(d.dark); } } catch (e) {}
      setLoaded(true);
    })();
  }, []);

  const save = useCallback(async (p, t, dk) => {
    try { await window.storage.set(STORAGE_KEY, JSON.stringify({ palette: p, themes: t, dark: dk !== undefined ? dk : dark })); } catch (e) {}
  }, [dark]);

  const addToPalette = (hex) => { const h = hex || currentHex; if (!palette.includes(h)) { const n = [...palette, h]; setPalette(n); save(n, themes); } };
  const removeFromPalette = (hex) => { const n = palette.filter(c => c !== hex); setPalette(n); save(n, themes); };
  const clearPalette = () => { setPalette([]); setActiveTheme(null); save([], themes); };
  const addHarmonyToPalette = () => { const u = harmonyColors.filter(c => !palette.includes(c)); if (u.length) { const n = [...palette, ...u]; setPalette(n); save(n, themes); } };
  const saveTheme = () => { if (!themeName.trim() || palette.length === 0) return; const t = { id: Date.now(), name: themeName.trim(), colors: [...palette] }; const n = [...themes, t]; setThemes(n); setThemeName(""); save(palette, n); };
  const deleteTheme = (id) => { const n = themes.filter(t => t.id !== id); setThemes(n); setActiveTheme(null); save(palette, n); };
  const loadTheme = (t) => { setPalette([...t.colors]); setActiveTheme(t.id); save(t.colors, themes); };
  const applyHex = () => { let h = hexInput.trim(); if (!h.startsWith("#")) h = "#" + h; if (/^#[0-9a-fA-F]{6}$/.test(h)) { const [hh, ss, ll] = hexToHsl(h); setHue(hh); setSat(ss); setLit(ll); setHexInput(""); } };
  const toggleDark = () => { const n = !dark; setDark(n); save(palette, themes, n); };

  const TABS = [{ id: "wheel", label: "Wheel" }, { id: "sliders", label: "Sliders" }, { id: "gradient", label: "Gradient" }, { id: "themes", label: "Themes" }];

  if (!loaded) return <div style={{ background: "#0c0c0c", color: "#333", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Mono', monospace" }}>loading…</div>;

  return (
    <div className={dark ? "dark" : ""} style={{ minHeight: "100vh" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=DM+Sans:wght@300;400;500;700&family=Instrument+Serif&display=swap" rel="stylesheet" />
      <style>{`
        :root {
          --background: oklch(1 0 0);
          --foreground: oklch(0.145 0 0);
          --card: oklch(1 0 0);
          --card-foreground: oklch(0.145 0 0);
          --primary: oklch(0.488 0.243 264.376);
          --primary-foreground: oklch(0.97 0.014 254.604);
          --secondary: oklch(0.967 0.001 286.375);
          --secondary-foreground: oklch(0.21 0.006 285.885);
          --muted: oklch(0.97 0 0);
          --muted-foreground: oklch(0.556 0 0);
          --accent: oklch(0.97 0 0);
          --accent-foreground: oklch(0.205 0 0);
          --destructive: oklch(0.577 0.245 27.325);
          --border: oklch(0.922 0 0);
          --input: oklch(0.922 0 0);
          --ring: oklch(0.708 0 0);
        }
        .dark {
          --background: oklch(0.145 0 0);
          --foreground: oklch(0.985 0 0);
          --card: oklch(0.205 0 0);
          --card-foreground: oklch(0.985 0 0);
          --primary: oklch(0.546 0.245 262.881);
          --primary-foreground: oklch(0.97 0.014 254.604);
          --secondary: oklch(0.274 0.006 286.033);
          --secondary-foreground: oklch(0.985 0 0);
          --muted: oklch(0.269 0 0);
          --muted-foreground: oklch(0.708 0 0);
          --accent: oklch(0.269 0 0);
          --accent-foreground: oklch(0.985 0 0);
          --destructive: oklch(0.704 0.191 22.216);
          --border: oklch(1 0 0 / 10%);
          --input: oklch(1 0 0 / 15%);
          --ring: oklch(0.556 0 0);
        }
        * { box-sizing: border-box; margin: 0; }
        ::-webkit-scrollbar { width: 3px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--border); }
        input[type=range] { -webkit-appearance: none; height: 3px; background: var(--border); border-radius: 0; outline: none; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; border-radius: 0; background: var(--primary); border: none; cursor: pointer; }
        .btn-primary { background: var(--primary); color: var(--primary-foreground); border: none; border-radius: 0; padding: 10px 16px; cursor: pointer; font-family: 'DM Mono', monospace; font-size: 11px; font-weight: 500; letter-spacing: 1px; text-transform: uppercase; transition: opacity .15s; }
        .btn-primary:hover { opacity: .85; }
        .btn-secondary { background: var(--secondary); color: var(--secondary-foreground); border: 1px solid var(--border); border-radius: 0; padding: 10px 16px; cursor: pointer; font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 1px; text-transform: uppercase; transition: all .15s; }
        .btn-secondary:hover { background: var(--accent); }
        .studio-root { background: var(--background); color: var(--foreground); font-family: 'DM Sans', sans-serif; min-height: 100vh; }
        .input-field { background: var(--input); border: 1px solid var(--border); border-radius: 0; padding: 8px 10px; color: var(--foreground); font-family: 'DM Mono', monospace; font-size: 12px; outline: none; }
        .input-field:focus { border-color: var(--primary); }
      `}</style>

      <div className="studio-root">
        <div style={{ padding: "18px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <h1 style={{ fontFamily: "'Instrument Serif', serif", fontSize: 26, fontWeight: 400, letterSpacing: -0.5 }}>Color Studio</h1>
            <span style={{ fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace", letterSpacing: 1.5 }}>v2</span>
          </div>
          <button onClick={toggleDark} style={{ background: "var(--secondary)", border: "1px solid var(--border)", color: "var(--secondary-foreground)", padding: "5px 12px", borderRadius: 0, cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: 1 }}>
            {dark ? "☀ LIGHT" : "● DARK"}
          </button>
        </div>

        <div style={{ display: "flex", padding: "0 24px", borderBottom: "1px solid var(--border)", overflowX: "auto" }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              background: "none", border: "none", borderBottom: tab === t.id ? "2px solid var(--primary)" : "2px solid transparent",
              color: tab === t.id ? "var(--foreground)" : "var(--muted-foreground)", padding: "10px 18px", cursor: "pointer",
              fontSize: 11, fontFamily: "'DM Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase", transition: "all .2s", whiteSpace: "nowrap"
            }}>{t.label}</button>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 360px", padding: "20px 24px", minWidth: 300, borderRight: "1px solid var(--border)" }}>

            {tab === "wheel" && (
              <div>
                <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 20, alignItems: "flex-start" }}>
                  <ColorWheel hue={hue} sat={sat} lit={lit} onChangeHue={setHue} onChangeSat={setSat} onChangeLit={setLit} size={200} />
                  <div style={{ flex: 1, minWidth: 140 }}>
                    <div style={{ width: "100%", height: 56, background: currentHex, marginBottom: 10, display: "flex", alignItems: "end", justifyContent: "space-between", padding: "0 10px 6px" }}>
                      <span style={{ fontSize: 13, fontFamily: "'DM Mono', monospace", color: contrastOn(currentHex), fontWeight: 500 }}>{currentHex}</span>
                      <CopyBtn text={currentHex} />
                    </div>
                    <div style={{ display: "flex", gap: 6, fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace", marginBottom: 4 }}>
                      <span>rgb({r},{g},{b})</span><CopyBtn text={`rgb(${r},${g},${b})`} />
                    </div>
                    <div style={{ display: "flex", gap: 6, fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace", marginBottom: 12 }}>
                      <span>hsl({hue},{sat}%,{lit}%)</span><CopyBtn text={`hsl(${hue},${sat}%,${lit}%)`} />
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input value={hexInput} onChange={e => setHexInput(e.target.value)} onKeyDown={e => e.key === "Enter" && applyHex()} placeholder="#hex" className="input-field" style={{ flex: 1 }} />
                      <button onClick={applyHex} className="btn-secondary" style={{ padding: "6px 12px" }}>Set</button>
                    </div>
                  </div>
                </div>
                <div style={{ marginBottom: 8 }}><span style={{ fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace", letterSpacing: 2, textTransform: "uppercase" }}>Harmony</span></div>
                <div style={{ display: "flex", gap: 3, flexWrap: "wrap", marginBottom: 12 }}>
                  {HARMONIES.map(h => (
                    <button key={h} onClick={() => setHarmony(h)} style={{
                      background: harmony === h ? "var(--primary)" : "transparent", border: `1px solid ${harmony === h ? "var(--primary)" : "var(--border)"}`,
                      color: harmony === h ? "var(--primary-foreground)" : "var(--muted-foreground)", padding: "4px 10px", borderRadius: 0, cursor: "pointer",
                      fontSize: 10, fontFamily: "'DM Mono', monospace", transition: "all .15s", textTransform: "capitalize"
                    }}>{h}</button>
                  ))}
                </div>
                <div style={{ display: "flex", height: 44, overflow: "hidden", marginBottom: 10, border: "1px solid var(--border)" }}>
                  {harmonyColors.map((c, i) => (
                    <div key={i} style={{ flex: 1, background: c, display: "flex", alignItems: "end", justifyContent: "center", padding: 4, cursor: "pointer" }}
                      onClick={() => { const [h2, s2, l2] = hexToHsl(c); setHue(h2); setSat(s2); setLit(l2); }}>
                      <span style={{ fontSize: 8, fontFamily: "'DM Mono', monospace", color: contrastOn(c), opacity: .7 }}>{c}</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => addToPalette()} className="btn-primary" style={{ flex: 1 }}>+ Add Color</button>
                  <button onClick={addHarmonyToPalette} className="btn-secondary" style={{ flex: 1 }}>+ Add Harmony</button>
                </div>
              </div>
            )}

            {tab === "sliders" && (
              <div>
                <div style={{ width: "100%", height: 64, background: currentHex, marginBottom: 16, display: "flex", alignItems: "end", justifyContent: "space-between", padding: "0 14px 8px" }}>
                  <span style={{ fontSize: 16, fontFamily: "'DM Mono', monospace", color: contrastOn(currentHex), fontWeight: 500 }}>{currentHex}</span>
                  <div style={{ display: "flex", gap: 6 }}><CopyBtn text={currentHex} /><CopyBtn text={`rgb(${r},${g},${b})`} label="RGB" /><CopyBtn text={`hsl(${hue},${sat}%,${lit}%)`} label="HSL" /></div>
                </div>
                <Slider label="Hue" grad={hueGrad} value={hue} max={360} onChange={setHue} />
                <Slider label="Saturation" grad={satGrad} value={sat} max={100} onChange={setSat} />
                <Slider label="Lightness" grad={litGrad} value={lit} max={100} onChange={setLit} />
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                  <input value={hexInput} onChange={e => setHexInput(e.target.value)} onKeyDown={e => e.key === "Enter" && applyHex()} placeholder="#hex" className="input-field" style={{ flex: 1 }} />
                  <button onClick={applyHex} className="btn-secondary" style={{ padding: "8px 14px" }}>Set</button>
                </div>
                <button onClick={() => addToPalette()} className="btn-primary" style={{ width: "100%", marginTop: 14 }}>+ Add to Palette</button>
              </div>
            )}

            {tab === "gradient" && <GradientBuilder palette={palette} onAddToPalette={(hex) => addToPalette(hex)} />}

            {tab === "themes" && (
              <div>
                {themes.length === 0 ? (
                  <div style={{ color: "var(--muted-foreground)", fontSize: 13, textAlign: "center", padding: 32, border: "1px dashed var(--border)", fontStyle: "italic", opacity: .5 }}>No saved themes — build a palette first</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {themes.map(t => (
                      <div key={t.id} style={{ background: "var(--card)", padding: 14, border: activeTheme === t.id ? "1px solid var(--primary)" : "1px solid var(--border)", transition: "all .2s" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                          <span style={{ fontSize: 14, fontWeight: 500, color: "var(--card-foreground)" }}>{t.name}</span>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button onClick={() => loadTheme(t)} className="btn-secondary" style={{ padding: "3px 10px", fontSize: 10 }}>Load</button>
                            <CopyBtn text={`:root {\n${t.colors.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}\n}`} label="CSS" />
                            <button onClick={() => deleteTheme(t.id)} style={{ background: "none", border: "1px solid oklch(0.577 0.245 27.325 / 30%)", color: "var(--destructive)", padding: "3px 10px", borderRadius: 0, cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace" }}>×</button>
                          </div>
                        </div>
                        <div style={{ display: "flex", height: 36, overflow: "hidden", marginBottom: 6, border: "1px solid var(--border)" }}>
                          {t.colors.map((c, i) => <div key={i} style={{ flex: 1, background: c }} />)}
                        </div>
                        <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                          {t.colors.map((c, i) => <span key={i} style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", color: "var(--muted-foreground)", background: "var(--muted)", padding: "2px 5px" }}>{c}</span>)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div style={{ flex: "0 0 240px", padding: "20px", minWidth: 200 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 10, color: "var(--muted-foreground)", fontFamily: "'DM Mono', monospace", letterSpacing: 2, textTransform: "uppercase" }}>Palette ({palette.length})</span>
              {palette.length > 0 && <button onClick={clearPalette} style={{ background: "none", border: "none", color: "var(--muted-foreground)", cursor: "pointer", fontSize: 10, fontFamily: "'DM Mono', monospace", opacity: .5 }}>clear</button>}
            </div>
            {palette.length === 0 ? (
              <div style={{ color: "var(--muted-foreground)", fontSize: 11, fontStyle: "italic", padding: 16, textAlign: "center", border: "1px dashed var(--border)", opacity: .4 }}>Add colors to build your palette</div>
            ) : (
              <>
                <div style={{ display: "flex", height: 40, overflow: "hidden", marginBottom: 12, border: "1px solid var(--border)" }}>
                  {palette.map((c, i) => <div key={i} style={{ flex: 1, background: c }} />)}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 300, overflowY: "auto", marginBottom: 14 }}>
                  {palette.map((c, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 6px", background: "var(--card)", border: "1px solid var(--border)", cursor: "pointer" }}
                      onClick={() => { const [h2, s2, l2] = hexToHsl(c); setHue(h2); setSat(s2); setLit(l2); }}>
                      <div style={{ width: 22, height: 22, background: c, flexShrink: 0 }} />
                      <span style={{ flex: 1, fontSize: 11, fontFamily: "'DM Mono', monospace", color: "var(--muted-foreground)" }}>{c}</span>
                      <CopyBtn text={c} />
                      <button onClick={(e) => { e.stopPropagation(); removeFromPalette(c); }} style={{ background: "none", border: "none", color: "var(--muted-foreground)", cursor: "pointer", fontSize: 13, lineHeight: 1, padding: "0 2px", opacity: .5 }}>×</button>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input value={themeName} onChange={e => setThemeName(e.target.value)} onKeyDown={e => e.key === "Enter" && saveTheme()} placeholder="Theme name…" className="input-field" style={{ flex: 1, fontSize: 11 }} />
                  <button onClick={saveTheme} className="btn-primary" style={{ padding: "7px 12px", fontSize: 11 }}>Save</button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
