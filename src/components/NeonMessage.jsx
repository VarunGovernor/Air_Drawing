import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const GESTURE_MESSAGES = {
  FINGER_HEART: {
    text: 'I love youuuuuuuuuuu My baby Swethaluuuuu 💗',
    color: '#ff69b4',
    glow: '#ff1493',
    emoji: '🫶',
  },
  THUMBS_UP: {
    text: 'I miss youuuuuuuuuuuu bujjiammaaa',
    color: '#00ffcc',
    glow: '#00ffcc',
    emoji: '👍',
  },
  L_SHAPE: {
    text: 'Now show me your boobies 😋😋',
    color: '#bf00ff',
    glow: '#ff00ff',
    emoji: '🤙',
  },
};

export default function NeonMessage({ gesture }) {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState(null);

  // useRef so cleanup always sees the current timer — no stale closure
  const timerRef = useRef(null);

  useEffect(() => {
    const msg = GESTURE_MESSAGES[gesture];

    // Always cancel any pending timer first
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (msg) {
      // Hold gesture for 500ms before firing, to ignore accidental flickers
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setConfig(msg);
        setVisible(true);
      }, 500);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [gesture]);

  // Auto-dismiss after 3s
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setVisible(false), 3000);
    return () => clearTimeout(t);
  }, [visible]);

  if (!config) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={config.text}
          initial={{ opacity: 0, scale: 0.7, y: 40 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 1.1, y: -30 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            pointerEvents: 'none',
          }}
        >
          <div style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse at center, ${config.glow}22 0%, transparent 70%)`,
          }} />

          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 0.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              fontSize: '80px',
              lineHeight: 1,
              marginBottom: '24px',
              filter: `drop-shadow(0 0 20px ${config.glow})`,
            }}
          >
            {config.emoji}
          </motion.div>

          <motion.p
            animate={{ opacity: [1, 0.75, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              margin: 0,
              padding: '0 40px',
              fontSize: 'clamp(28px, 5vw, 52px)',
              fontWeight: 800,
              fontFamily: "'Segoe UI', system-ui, sans-serif",
              textAlign: 'center',
              color: config.color,
              textShadow: [
                `0 0 10px ${config.glow}`,
                `0 0 30px ${config.glow}`,
                `0 0 60px ${config.glow}`,
                `0 0 100px ${config.glow}`,
              ].join(', '),
              letterSpacing: '1px',
              lineHeight: 1.3,
            }}
          >
            {config.text}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
