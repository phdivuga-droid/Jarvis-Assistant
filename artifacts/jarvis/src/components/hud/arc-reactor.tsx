import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export type ReactorState = "idle" | "listening" | "processing" | "speaking" | "alert";

interface Props {
  state: ReactorState;
  size?: number;
  label?: string;
  powerPercent?: number;
}

const STATE_LABEL: Record<ReactorState, string> = {
  idle:       "STANDBY",
  listening:  "LISTENING",
  processing: "PROCESSING",
  speaking:   "TRANSMITTING",
  alert:      "ALERT",
};

const STATE_COLOR: Record<ReactorState, string> = {
  idle:       "hsl(193 95% 48%)",
  listening:  "hsl(193 100% 62%)",
  processing: "hsl(200 100% 70%)",
  speaking:   "hsl(38 92% 58%)",
  alert:      "hsl(0 86% 58%)",
};

const SPIN_SPEED: Record<ReactorState, number> = {
  idle:       22,
  listening:  10,
  processing: 3.5,
  speaking:   8,
  alert:      1.5,
};

export function ArcReactor({ state, size = 320, label, powerPercent = 87 }: Props) {
  const color     = STATE_COLOR[state];
  const spinSpeed = SPIN_SPEED[state];
  const isAlert   = state === "alert";
  const corePulse = state === "listening" ? 1.2 : state === "processing" ? 0.5 : state === "alert" ? 0.4 : 2.2;

  // Power ring arc — convert % to SVG arc
  const R = 97;
  const C = 2 * Math.PI * R;
  const powerDash = (powerPercent / 100) * C;
  const powerGap  = C - powerDash;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* ── Outermost power ring (static fill showing %) ──────────── */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 200 200"
        className="absolute inset-0"
      >
        {/* Track */}
        <circle
          cx={100} cy={100} r={R}
          fill="none"
          stroke={color}
          strokeWidth={1.2}
          strokeOpacity={0.12}
        />
        {/* Fill */}
        <motion.circle
          cx={100} cy={100} r={R}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeOpacity={0.55}
          strokeLinecap="round"
          strokeDasharray={`${powerDash} ${powerGap}`}
          strokeDashoffset={C * 0.25}
          animate={{ strokeDasharray: [`${powerDash} ${powerGap}`] }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
        />
      </svg>

      {/* ── Outer rotating tick ring ───────────────────────────────── */}
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 200 200"
        className="absolute inset-0"
        animate={{ rotate: 360 }}
        transition={{ duration: spinSpeed, ease: "linear", repeat: Infinity }}
      >
        {Array.from({ length: 18 }).map((_, i) => {
          const angle   = (i / 18) * Math.PI * 2;
          const isMajor = i % 3 === 0;
          const r1 = isMajor ? 90 : 89;
          const r2 = isMajor ? 83 : 85;
          return (
            <line
              key={i}
              x1={100 + Math.cos(angle) * r1}
              y1={100 + Math.sin(angle) * r1}
              x2={100 + Math.cos(angle) * r2}
              y2={100 + Math.sin(angle) * r2}
              stroke={color}
              strokeWidth={isMajor ? 1.8 : 0.8}
              opacity={isMajor ? 0.8 : 0.3}
            />
          );
        })}
        {/* Outer dashed ring */}
        <circle
          cx={100} cy={100} r={91}
          fill="none"
          stroke={color}
          strokeWidth={0.6}
          opacity={0.3}
          strokeDasharray="3 8"
        />
      </motion.svg>

      {/* ── Mid counter-rotating ring ──────────────────────────────── */}
      <motion.svg
        width={size * 0.78}
        height={size * 0.78}
        viewBox="0 0 200 200"
        className="absolute"
        animate={{ rotate: -360 }}
        transition={{ duration: spinSpeed * 0.75, ease: "linear", repeat: Infinity }}
      >
        <circle
          cx={100} cy={100} r={88}
          fill="none"
          stroke={color}
          strokeWidth={1.2}
          opacity={0.5}
          strokeDasharray="45 10 15 10"
        />
        <circle
          cx={100} cy={100} r={72}
          fill="none"
          stroke={color}
          strokeWidth={0.5}
          opacity={0.25}
        />
      </motion.svg>

      {/* ── Inner segment ring (triangle segments) ─────────────────── */}
      <motion.svg
        width={size * 0.55}
        height={size * 0.55}
        viewBox="0 0 200 200"
        className="absolute"
        animate={{ rotate: isAlert ? 360 : 0 }}
        transition={isAlert ? { duration: 2, ease: "linear", repeat: Infinity } : { duration: 0 }}
      >
        {Array.from({ length: 6 }).map((_, i) => {
          const a1 = (i / 6) * Math.PI * 2 - Math.PI / 12;
          const a2 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 12 - 0.12;
          const r  = 82;
          const x1 = 100 + Math.cos(a1) * r;
          const y1 = 100 + Math.sin(a1) * r;
          const x2 = 100 + Math.cos(a2) * r;
          const y2 = 100 + Math.sin(a2) * r;
          return (
            <path
              key={i}
              d={`M 100 100 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
              fill={color}
              opacity={0.07 + (isAlert ? 0.06 : 0)}
              stroke={color}
              strokeWidth={0.5}
              strokeOpacity={0.4}
            />
          );
        })}
      </motion.svg>

      {/* ── Energy arc lines (Iron Man MKIII style) ────────────────── */}
      <svg
        width={size * 0.6}
        height={size * 0.6}
        viewBox="0 0 200 200"
        className="absolute"
      >
        {[30, 120, 210, 300].map((deg, i) => {
          const rad = (deg * Math.PI) / 180;
          const x1  = 100 + Math.cos(rad) * 30;
          const y1  = 100 + Math.sin(rad) * 30;
          const x2  = 100 + Math.cos(rad) * 72;
          const y2  = 100 + Math.sin(rad) * 72;
          return (
            <motion.line
              key={i}
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={color}
              strokeWidth={0.8}
              strokeLinecap="round"
              strokeDasharray="20"
              animate={{
                strokeDashoffset: [20, -20],
                opacity: [0.2, 0.9, 0.2],
              }}
              transition={{
                duration: 1.8,
                ease: "easeInOut",
                repeat: Infinity,
                delay: i * 0.45,
              }}
            />
          );
        })}
      </svg>

      {/* ── Pulsing glow halo ──────────────────────────────────────── */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width:      size * 0.34,
          height:     size * 0.34,
          background: `radial-gradient(circle, ${color} 0%, ${color}50 40%, transparent 70%)`,
          filter:     "blur(3px)",
        }}
        animate={{
          scale:   [1, isAlert ? 1.3 : 1.18, 1],
          opacity: [0.6, 1, 0.6],
        }}
        transition={{ duration: corePulse, ease: "easeInOut", repeat: Infinity }}
      />

      {/* ── Solid bright core ─────────────────────────────────────── */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width:     size * 0.18,
          height:    size * 0.18,
          background: color,
          boxShadow: `0 0 ${size * 0.1}px ${color}, 0 0 ${size * 0.2}px ${color}60, 0 0 ${size * 0.06}px ${color}`,
        }}
        animate={{ scale: [1, isAlert ? 1.15 : 1.08, 1] }}
        transition={{ duration: corePulse, ease: "easeInOut", repeat: Infinity }}
      />

      {/* ── Inner circle detail ───────────────────────────────────── */}
      <motion.div
        className="absolute rounded-full border"
        style={{
          width:       size * 0.11,
          height:      size * 0.11,
          borderColor: `${color}80`,
          borderWidth: 1,
        }}
        animate={{ rotate: -360 }}
        transition={{ duration: spinSpeed * 0.5, ease: "linear", repeat: Infinity }}
      />

      {/* ── Center label ──────────────────────────────────────────── */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
        <div
          className="font-mono text-[10px] tracking-[0.4em] mt-[44%]"
          style={{
            color,
            textShadow: `0 0 10px ${color}`,
          }}
        >
          {label ?? STATE_LABEL[state]}
        </div>
        {/* Power % — small subtitle */}
        <div
          className="font-mono text-[8px] tracking-[0.2em] opacity-60"
          style={{ color }}
        >
          {powerPercent}% POWER
        </div>
      </div>
    </div>
  );
}
