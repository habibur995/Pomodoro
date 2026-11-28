import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  Settings,
  Coffee,
  Brain,
  Timer,
  TrendingUp,
  Target,
  X,
  Check,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

// Types
type TimerMode = "focus" | "shortBreak" | "longBreak";

interface TimerSettings {
  focus: number;
  shortBreak: number;
  longBreak: number;
  longBreakInterval: number;
}

interface FocusSession {
  date: string;
  duration: number; // in seconds
  completedAt: string;
}

interface TodayStats {
  totalFocusSeconds: number;
  sessionsCompleted: number;
  sessions: FocusSession[];
}

// Utility functions
const getTodayKey = (): string => {
  return new Date().toISOString().split("T")[0];
};

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
};

const formatMinutes = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
};

// Load/Save from localStorage
const loadSettings = (): TimerSettings => {
  try {
    const saved = localStorage.getItem("pomodoro-settings");
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return { focus: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 };
};

const saveSettings = (settings: TimerSettings): void => {
  localStorage.setItem("pomodoro-settings", JSON.stringify(settings));
};

const loadTodayStats = (): TodayStats => {
  try {
    const saved = localStorage.getItem(`pomodoro-stats-${getTodayKey()}`);
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return { totalFocusSeconds: 0, sessionsCompleted: 0, sessions: [] };
};

const saveTodayStats = (stats: TodayStats): void => {
  localStorage.setItem(`pomodoro-stats-${getTodayKey()}`, JSON.stringify(stats));
};

// Mode configuration
const modeConfig: Record<TimerMode, { label: string; icon: React.ReactNode; color: string; bgColor: string; ringColor: string }> = {
  focus: {
    label: "Focus",
    icon: <Brain size={20} />,
    color: "text-focus-light",
    bgColor: "bg-focus",
    ringColor: "#ff6b6b",
  },
  shortBreak: {
    label: "Short Break",
    icon: <Coffee size={20} />,
    color: "text-short-break-light",
    bgColor: "bg-short-break",
    ringColor: "#2ecc71",
  },
  longBreak: {
    label: "Long Break",
    icon: <Coffee size={20} />,
    color: "text-long-break-light",
    bgColor: "bg-long-break",
    ringColor: "#3498db",
  },
};

// Circular Progress Component
const CircularProgress: React.FC<{
  progress: number;
  color: string;
  size?: number;
  strokeWidth?: number;
}> = ({ progress, color, size = 280, strokeWidth = 8 }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - progress * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={strokeWidth}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.5, ease: "easeInOut" }}
      />
    </svg>
  );
};

// Settings Panel Component
const SettingsPanel: React.FC<{
  settings: TimerSettings;
  onSettingsChange: (settings: TimerSettings) => void;
  onClose: () => void;
}> = ({ settings, onSettingsChange, onClose }) => {
  const [localSettings, setLocalSettings] = useState<TimerSettings>(settings);

  const handleSave = () => {
    onSettingsChange(localSettings);
    onClose();
  };

  const adjustValue = (key: keyof TimerSettings, delta: number) => {
    setLocalSettings((prev) => ({
      ...prev,
      [key]: Math.max(1, Math.min(120, prev[key] + delta)),
    }));
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-surface-light rounded-2xl p-6 w-full max-w-md shadow-2xl border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <Settings size={20} />
            Settings
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X size={20} className="text-text-secondary" />
          </button>
        </div>

        <div className="space-y-5">
          {([
            { key: "focus" as keyof TimerSettings, label: "Focus Duration", icon: <Brain size={16} className="text-focus-light" /> },
            { key: "shortBreak" as keyof TimerSettings, label: "Short Break", icon: <Coffee size={16} className="text-short-break-light" /> },
            { key: "longBreak" as keyof TimerSettings, label: "Long Break", icon: <Coffee size={16} className="text-long-break-light" /> },
            { key: "longBreakInterval" as keyof TimerSettings, label: "Long Break After (sessions)", icon: <Target size={16} className="text-text-secondary" /> },
          ]).map(({ key, label, icon }) => (
            <div key={key} className="flex items-center justify-between">
              <label className="text-text-secondary flex items-center gap-2">
                {icon}
                {label}
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => adjustValue(key, -1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                >
                  <ChevronDown size={16} className="text-text-secondary" />
                </button>
                <input
                  type="number"
                  value={localSettings[key]}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 1;
                    setLocalSettings((prev) => ({ ...prev, [key]: Math.max(1, Math.min(120, val)) }));
                  }}
                  className="w-16 text-center bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-text-primary focus:outline-none focus:border-white/30"
                />
                <button
                  onClick={() => adjustValue(key, 1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                >
                  <ChevronUp size={16} className="text-text-secondary" />
                </button>
                <span className="text-text-secondary text-sm w-10">min</span>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleSave}
          className="mt-6 w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 transition-colors text-text-primary font-medium flex items-center justify-center gap-2"
        >
          <Check size={18} />
          Save Settings
        </button>
      </motion.div>
    </motion.div>
  );
};

// Main App Component
const App: React.FC = () => {
  const [mode, setMode] = useState<TimerMode>("focus");
  const [settings, setSettings] = useState<TimerSettings>(loadSettings);
  const [timeLeft, setTimeLeft] = useState(settings.focus * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [todayStats, setTodayStats] = useState<TodayStats>(loadTodayStats);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const totalTime = settings[mode] * 60;
  const progress = 1 - timeLeft / totalTime;

  // Timer logic
  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isRunning) {
      handleTimerComplete();
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, timeLeft]);

  const handleTimerComplete = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);

    if (mode === "focus") {
      // Record completed focus session
      const sessionDuration = settings.focus * 60;
      const newSession: FocusSession = {
        date: getTodayKey(),
        duration: sessionDuration,
        completedAt: new Date().toISOString(),
      };

      setTodayStats((prev) => {
        const updated: TodayStats = {
          totalFocusSeconds: prev.totalFocusSeconds + sessionDuration,
          sessionsCompleted: prev.sessionsCompleted + 1,
          sessions: [...prev.sessions, newSession],
        };
        saveTodayStats(updated);
        return updated;
      });

      const newCompleted = completedSessions + 1;
      setCompletedSessions(newCompleted);

      // Play notification sound
      playNotificationSound();

      // Auto switch to break
      if (newCompleted % settings.longBreakInterval === 0) {
        switchMode("longBreak");
      } else {
        switchMode("shortBreak");
      }
    } else {
      // Break completed, switch back to focus
      playNotificationSound();
      switchMode("focus");
    }
  }, [mode, settings, completedSessions]);

  const playNotificationSound = () => {
    // Create a simple beep using Web Audio API
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.frequency.value = 800;
      oscillator.type = "sine";
      gainNode.gain.value = 0.3;
      oscillator.start();
      setTimeout(() => {
        oscillator.stop();
        audioCtx.close();
      }, 300);
    } catch (e) {}
  };

  const switchMode = (newMode: TimerMode) => {
    setMode(newMode);
    setTimeLeft(settings[newMode] * 60);
    setIsRunning(false);
    setSessionStartTime(null);
  };

  const handleStart = () => {
    if (!sessionStartTime) {
      setSessionStartTime(Date.now());
    }
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTimeLeft(settings[mode] * 60);
    setSessionStartTime(null);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  const handleSettingsChange = (newSettings: TimerSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
    if (!isRunning) {
      setTimeLeft(newSettings[mode] * 60);
    }
  };

  const currentConfig = modeConfig[mode];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 relative overflow-hidden">
      {/* Background gradient */}
      <div
        className="absolute inset-0 opacity-20 transition-all duration-1000"
        style={{
          background: `radial-gradient(ellipse at center, ${currentConfig.ringColor}22 0%, transparent 70%)`,
        }}
      />

      {/* Header */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="text-center mb-8 relative z-10"
      >
        <h1 className="text-3xl font-bold text-text-primary flex items-center justify-center gap-2">
          <Timer size={28} className={currentConfig.color} />
          Pomodoro
        </h1>
        <p className="text-text-secondary text-sm mt-1">Stay focused, stay productive</p>
      </motion.div>

      {/* Mode Tabs */}
      <motion.div
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex gap-2 mb-8 relative z-10"
      >
        {(Object.keys(modeConfig) as TimerMode[]).map((m) => (
          <button
            key={m}
            onClick={() => switchMode(m)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 flex items-center gap-1.5 ${
              mode === m
                ? `${modeConfig[m].bgColor} text-white shadow-lg`
                : "bg-white/5 text-text-secondary hover:bg-white/10"
            }`}
          >
            {modeConfig[m].icon}
            {modeConfig[m].label}
          </button>
        ))}
      </motion.div>

      {/* Timer Display */}
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="relative z-10 mb-8"
      >
        <div className="relative flex items-center justify-center">
          <CircularProgress progress={progress} color={currentConfig.ringColor} size={280} strokeWidth={8} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.span
                key={mode}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className={`text-xs font-medium uppercase tracking-wider mb-2 ${currentConfig.color}`}
              >
                {currentConfig.label}
              </motion.span>
            </AnimatePresence>
            <motion.span
              key={timeLeft}
              initial={{ scale: 1.1 }}
              animate={{ scale: 1 }}
              className="text-6xl font-bold text-text-primary tabular-nums"
            >
              {formatTime(timeLeft)}
            </motion.span>
            {isRunning && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="w-2 h-2 rounded-full mt-3 timer-pulse"
                style={{ backgroundColor: currentConfig.ringColor }}
              />
            )}
          </div>
        </div>
      </motion.div>

      {/* Controls */}
      <motion.div
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex items-center gap-4 mb-8 relative z-10"
      >
        <button
          onClick={handleReset}
          className="p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all duration-200 text-text-secondary hover:text-text-primary"
          title="Reset"
        >
          <RotateCcw size={22} />
        </button>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={isRunning ? handlePause : handleStart}
          className={`p-5 rounded-2xl ${currentConfig.bgColor} text-white shadow-lg hover:shadow-xl transition-all duration-200`}
          style={{ boxShadow: `0 8px 32px ${currentConfig.ringColor}40` }}
        >
          {isRunning ? <Pause size={28} /> : <Play size={28} className="ml-0.5" />}
        </motion.button>

        <button
          onClick={() => setShowSettings(true)}
          className="p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all duration-200 text-text-secondary hover:text-text-primary"
          title="Settings"
        >
          <Settings size={22} />
        </button>
      </motion.div>

      {/* Today's Stats */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="bg-surface-light/80 backdrop-blur-sm rounded-2xl p-5 border border-white/5">
          <h3 className="text-sm font-medium text-text-secondary flex items-center gap-2 mb-4">
            <TrendingUp size={16} />
            Today's Focus
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-text-primary">
                {formatMinutes(todayStats.totalFocusSeconds)}
              </div>
              <div className="text-xs text-text-secondary mt-1">Total Focus</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-text-primary">
                {todayStats.sessionsCompleted}
              </div>
              <div className="text-xs text-text-secondary mt-1">Sessions</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-text-primary">
                {completedSessions % settings.longBreakInterval}/{settings.longBreakInterval}
              </div>
              <div className="text-xs text-text-secondary mt-1">Until Long Break</div>
            </div>
          </div>

          {/* Session dots */}
          {todayStats.sessionsCompleted > 0 && (
            <div className="mt-4 pt-4 border-t border-white/5">
              <div className="flex items-center gap-1.5 flex-wrap">
                {Array.from({ length: todayStats.sessionsCompleted }).map((_, i) => (
                  <motion.div
                    key={i}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="w-3 h-3 rounded-full bg-focus/70"
                    title={`Session ${i + 1}`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <SettingsPanel
            settings={settings}
            onSettingsChange={handleSettingsChange}
            onClose={() => setShowSettings(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
