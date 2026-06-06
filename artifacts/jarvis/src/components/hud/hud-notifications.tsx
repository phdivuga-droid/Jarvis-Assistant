import { motion, AnimatePresence } from "framer-motion";
import { Bell, Calendar, Brain, X } from "lucide-react";
import type { HudNotification } from "@/hooks/use-hud-notifications";

interface Props {
  notifications: HudNotification[];
  onDismiss: (id: string) => void;
}

const TYPE_CONFIG = {
  agenda: {
    icon: <Calendar className="w-3.5 h-3.5" />,
    color: "border-amber-500/50 bg-amber-500/10",
    titleColor: "text-amber-300",
    dot: "bg-amber-400",
    glow: "shadow-amber-500/20",
  },
  autonomy: {
    icon: <Brain className="w-3.5 h-3.5" />,
    color: "border-violet-500/50 bg-violet-500/10",
    titleColor: "text-violet-300",
    dot: "bg-violet-400",
    glow: "shadow-violet-500/20",
  },
};

export function HudNotifications({ notifications, onDismiss }: Props) {
  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {notifications.map((notif) => {
          const cfg = TYPE_CONFIG[notif.type];
          return (
            <motion.div
              key={notif.id}
              layout
              initial={{ opacity: 0, x: 60, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className={`pointer-events-auto w-72 rounded-lg border shadow-xl ${cfg.color} ${cfg.glow} backdrop-blur-sm font-mono overflow-hidden`}
            >
              {/* Flash bar */}
              <motion.div
                className={`h-0.5 w-full ${cfg.dot}`}
                animate={{ opacity: [1, 0.3, 1, 0.3, 1] }}
                transition={{ duration: 0.6, times: [0, 0.25, 0.5, 0.75, 1] }}
              />

              <div className="p-3 flex items-start gap-3">
                <div className="flex-shrink-0 mt-0.5">
                  <motion.div
                    className={`${cfg.titleColor}`}
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 0.4, repeat: 2 }}
                  >
                    {cfg.icon}
                  </motion.div>
                </div>
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className={`text-[10px] uppercase tracking-[0.25em] font-bold ${cfg.titleColor}`}>
                    {notif.title}
                  </div>
                  <div className="text-[11px] text-foreground/80 leading-snug">
                    {notif.body}
                  </div>
                  <div className="text-[9px] text-muted-foreground/50">
                    {new Date(notif.at).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
                <button
                  onClick={() => onDismiss(notif.id)}
                  className="flex-shrink-0 p-0.5 rounded hover:bg-white/10 text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

// Notification badge for top status bar
export function NotificationBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      className="flex items-center gap-1.5 text-[10px] text-amber-400"
    >
      <motion.div
        className="w-1.5 h-1.5 rounded-full bg-amber-400"
        animate={{ opacity: [1, 0.3, 1] }}
        transition={{ duration: 1, repeat: Infinity }}
      />
      <Bell className="w-3 h-3" />
      <span className="font-mono">{count}</span>
    </motion.div>
  );
}
