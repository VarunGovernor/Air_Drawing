import React from 'react';
import { motion } from 'framer-motion';

/**
 * Bottom-center mode switcher — two tabs: Drawing and Gestures.
 * Floats above the gesture-status pill at the bottom of the screen.
 */
export default function ModeSwitcher({ mode, onChange }) {
  const tabs = [
    { id: 'drawing', label: '✏️ Drawing', sub: 'Point to draw' },
    { id: 'gestures', label: '🤟 Gestures', sub: 'Heart · Thumbs · L' },
  ];

  return (
    <div className="mode-switcher">
      {tabs.map((tab) => {
        const active = mode === tab.id;
        return (
          <motion.button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`mode-tab ${active ? 'mode-tab--active' : ''}`}
            whileTap={{ scale: 0.95 }}
            style={{
              '--tab-glow': active
                ? tab.id === 'drawing'
                  ? '#00ffff'
                  : '#ff69b4'
                : 'transparent',
            }}
          >
            <span className="mode-tab__label">{tab.label}</span>
            <span className="mode-tab__sub">{tab.sub}</span>
            {active && (
              <motion.div
                layoutId="mode-indicator"
                className="mode-tab__indicator"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
