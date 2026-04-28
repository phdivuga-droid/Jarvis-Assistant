import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export type ReactorState = "idle" | "listening" | "processing" | "speaking";

interface Props {
  state: ReactorState;
  size?: number;
  label?: string;
}

const STATE_LABEL: Record<ReactorState, string> = {
  idle: "STANDBY",
  listening: "LISTENING",
  processing: "PROCESSING",
  speaking: "TRANSMITTING",
};

const STATE_COLOR: Record<ReactorState, string> = {
  idle: "hsl(190 90% 50%)",
  listening: "hsl(190 100% 60%)",
  processing: "hsl(195 100% 65%)",
  speaking: "hsl(28 100% 60%)",
};

export function ArcReactor({ state, size = 320, label }: Props) {
  const color = STATE_COLOR[state];
  const corePulse = state === "listening" ? 1.4 : state === "processing" ? 0.6 : 2.4;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* Outer rotating ring */}
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 200 200"
        className="absolute inset-0"
        animate={{ rotate: 360 }}
        transition={{ duration: state === "processing" ? 4 : 24, ease: "linear", repeat: Infinity }}
      >
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i / 12) * Math.PI * 2;
          const x1 = 100 + Math.cos(angle) * 92;
          const y1 = 100 + Math.sin(angle) * 92;
          const x2 = 100 + Math.cos(angle) * 84;
          const y2 = 100 + Math.sin(angle) * 84;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={color}
              strokeWidth={1.5}
              opacity={0.6}
            />
          );
        })}
        <circle
          cx={100}
          cy={100}
          r={94}
          fill="none"
          stroke={color}
          strokeWidth={0.8}
          opacity={0.4}
          strokeDasharray="2 6"
        />
      </motion.svg>

      {/* Mid counter-rotating ring */}
      <motion.svg
        width={size * 0.78}
        height={size * 0.78}
        viewBox="0 0 200 200"
        className="absolute"
        animate={{ rotate: -360 }}
        transition={{ duration: state === "processing" ? 3 : 18, ease: "linear", repeat: Infinity }}
      >
        <circle
          cx={100}
          cy={100}
          r={88}
          fill="none"
          stroke={color}
          strokeWidth={1}
          opacity={0.6}
          strokeDasharray="40 8 12 8"
        />
        <circle
          cx={100}
          cy={100}
          r={72}
          fill="none"
          stroke={color}
          strokeWidth={0.6}
          opacity={0.3}
        />
      </motion.svg>

      {/* Inner segments */}
      <svg
        width={size * 0.55}
        height={size * 0.55}
        viewBox="0 0 200 200"
        className="absolute"
      >
        {Array.from({ length: 8 }).map((_, i) => {
          const a1 = (i / 8) * Math.PI * 2;
          const a2 = ((i + 1) / 8) * Math.PI * 2 - 0.06;
          const r = 80;
          const x1 = 100 + Math.cos(a1) * r;
          const y1 = 100 + Math.sin(a1) * r;
          const x2 = 100 + Math.cos(a2) * r;
          const y2 = 100 + Math.sin(a2) * r;
          return (
            <path
              key={i}
              d={`M 100 100 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
              fill={color}
              opacity={0.06}
              stroke={color}
              strokeWidth={0.4}
            />
          );
        })}
      </svg>

      {/* Pulsing core */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: size * 0.32,
          height: size * 0.32,
          background: `radial-gradient(circle, ${color} 0%, ${color}40 40%, transparent 70%)`,
          filter: "blur(2px)",
        }}
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.7, 1, 0.7],
        }}
        transition={{ duration: corePulse, ease: "easeInOut", repeat: Infinity }}
      />
      <motion.div
        className="absolute rounded-full"
        style={{
          width: size * 0.18,
          height: size * 0.18,
          background: color,
          boxShadow: `0 0 30px ${color}, 0 0 60px ${color}80`,
        }}
        animate={{
          scale: [1, 1.08, 1],
        }}
        transition={{ duration: corePulse, ease: "easeInOut", repeat: Infinity }}
      />

      {/* Center label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div
          className={cn(
            "font-mono text-[10px] tracking-[0.4em] mt-[40%]",
          )}
          style={{ color }}
        >
          {label ?? STATE_LABEL[state]}
        </div>
      </div>
    </div>
  );
}
