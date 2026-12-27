import React, { useState, useRef, useEffect } from 'react';
import { Plus, Home, Search, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface RadialActionButtonProps {
  onUploadClick: () => void;
  onSearchClick: () => void;
  onHomeClick: () => void;
  onProfileClick: () => void;
  isSearchActive?: boolean;
}

export function RadialActionButton({
  onUploadClick,
  onSearchClick,
  onHomeClick,
  onProfileClick,
  isSearchActive = false,
}: RadialActionButtonProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTouchHolding, setIsTouchHolding] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const leaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const touchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => setIsExpanded(true), 300);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    leaveTimeoutRef.current = setTimeout(() => setIsExpanded(false), 500);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    touchTimeoutRef.current = setTimeout(() => {
      setIsTouchHolding(true);
      setIsExpanded(true);
    }, 300);
  };

  const handleTouchEnd = () => {
    if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);
    if (!isTouchHolding) onUploadClick();
    setIsTouchHolding(false);
    setIsExpanded(false);
  };

  const handleCenterClick = () => {
    if (!isExpanded) onUploadClick();
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
      if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);
    };
  }, []);

  const radialButtons = [
    { icon: Home, label: 'Home', position: 'top', onClick: onHomeClick },
    { icon: Plus, label: 'Upload', position: 'left', onClick: onUploadClick },
    { icon: Search, label: 'Search', position: 'right', onClick: onSearchClick, hasIndicator: isSearchActive },
    { icon: User, label: 'Profile', position: 'bottom', onClick: onProfileClick },
  ];

  const getPosition = (position: string) => {
    const distance = 80;
    switch (position) {
      case 'top': return { x: 0, y: -distance };
      case 'left': return { x: -distance, y: 0 };
      case 'right': return { x: distance, y: 0 };
      case 'bottom': return { x: 0, y: distance };
      default: return { x: 0, y: 0 };
    }
  };

  return (
    <div className="fixed z-50 bottom-14 right-14 sm:bottom-24 sm:right-24">
      <div
        className="relative"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Circular backdrop */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full -z-10"
              style={{
                width: '208px',
                height: '208px',
                background: 'rgba(255, 255, 255, 0.22)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.4)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)',
              }}
            />
          )}
        </AnimatePresence>

        {/* Radial buttons */}
        <AnimatePresence>
          {isExpanded &&
            radialButtons.map((button, index) => {
              const pos = getPosition(button.position);
              return (
                <motion.button
                  key={button.label}
                  initial={{ scale: 0, opacity: 0, x: 0, y: 0 }}
                  animate={{ scale: 1, opacity: 1, x: pos.x, y: pos.y }}
                  exit={{ scale: 0, opacity: 0, x: 0, y: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20, delay: index * 0.05 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    button.onClick();
                    setIsExpanded(false);
                  }}
                  className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full shadow-lg border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    button.hasIndicator
                      ? 'bg-blue-50 border-blue-300 text-blue-600'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300'
                  }`}
                  aria-label={button.label}
                >
                  <button.icon className="w-4 h-4" />
                  <span className="text-[9px] font-medium leading-none">{button.label}</span>
                  {/* Active indicator dot */}
                  {button.hasIndicator && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-blue-500 rounded-full border-2 border-white" />
                  )}
                </motion.button>
              );
            })}
        </AnimatePresence>

        {/* Center button — shows dot when search is active but panel is collapsed */}
        <motion.button
          onClick={handleCenterClick}
          className="relative w-[54px] h-[54px] bg-gray-100 rounded-full shadow-xl flex items-center justify-center text-gray-700 hover:bg-gray-200 transition-colors"
          style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.12), inset 0 2px 4px rgba(255,255,255,0.5)' }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Upload document"
        >
          <Plus className="w-6 h-6" />
          {/* Active filter dot on center button */}
          {isSearchActive && !isExpanded && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-blue-500 rounded-full border-2 border-white"
            />
          )}
        </motion.button>
      </div>
    </div>
  );
}
