import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Home, Plus, Search, User } from 'lucide-react';

interface RadialActionButtonProps {
  onCenterClick: () => void;
  onAction: (action: string) => void;
}

interface ActionButton {
  icon: React.ReactNode;
  label: string;
  action: string;
  angle: number;
}

export function RadialActionButton({ onCenterClick, onAction }: RadialActionButtonProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTouchHolding, setIsTouchHolding] = useState(false);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);

  const actionButtons: ActionButton[] = [
    { icon: <Home size={20} />, label: 'Dashboard', action: 'home', angle: 0 },
    { icon: <Plus size={20} />, label: 'Upload', action: 'upload', angle: 90 },
    { icon: <Search size={20} />, label: 'Repository', action: 'search', angle: 180 },
    { icon: <User size={20} />, label: 'Profile', action: 'profile', angle: 270 },
  ];

  const radius = 100;

  const handleMouseEnter = () => {
    // Small delay before expanding (300ms)
    hoverTimerRef.current = setTimeout(() => {
      setIsExpanded(true);
    }, 300);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }
    setIsExpanded(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    
    // Start long press timer
    longPressTimerRef.current = setTimeout(() => {
      setIsTouchHolding(true);
      setIsExpanded(true);
    }, 300);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }

    // If not holding, treat as a click
    if (!isTouchHolding) {
      onCenterClick();
    }

    setIsTouchHolding(false);
    setIsExpanded(false);
  };

  const handleTouchMove = () => {
    // Cancel long press if finger moves
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
  };

  const handleActionClick = (action: string) => {
    onAction(action);
    setIsExpanded(false);
  };

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const getPosition = (angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return {
      x: Math.sin(radians) * radius,
      y: -Math.cos(radians) * radius,
    };
  };

  return (
    <div className="relative inline-block">
      <div
        className="relative"
        style={{ width: '280px', height: '280px' }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Secondary Action Buttons */}
        <AnimatePresence>
          {isExpanded && actionButtons.map((button, index) => {
            const pos = getPosition(button.angle);
            return (
              <motion.button
                key={button.action}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ 
                  scale: 1, 
                  opacity: 1,
                  x: pos.x,
                  y: pos.y,
                }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 20,
                  delay: index * 0.05,
                }}
                onClick={() => handleActionClick(button.action)}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 bg-white rounded-full shadow-lg hover:shadow-xl transition-shadow flex items-center justify-center text-slate-700 hover:text-blue-600 hover:scale-110 border border-slate-200"
                aria-label={button.label}
              >
                {button.icon}
              </motion.button>
            );
          })}
        </AnimatePresence>

        {/* Center Button */}
        <motion.button
          onClick={onCenterClick}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchMove={handleTouchMove}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 bg-white rounded-full shadow-xl hover:shadow-2xl transition-all flex items-center justify-center text-slate-800 hover:text-blue-600 border-2 border-slate-200 hover:border-blue-300 z-10"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Upload Document"
        >
          <Plus size={32} strokeWidth={2} />
        </motion.button>

        {/* Background Ring (visible when expanded) */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-slate-200/30 rounded-full pointer-events-none"
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
