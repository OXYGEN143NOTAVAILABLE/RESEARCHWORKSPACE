import React, { useState, useRef, useEffect } from 'react';
import { Plus, Home, Search, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface RadialActionButtonProps {
  onUploadClick: () => void;
}

export function RadialActionButton({ onUploadClick }: RadialActionButtonProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTouchHolding, setIsTouchHolding] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const leaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const touchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    // Clear any pending leave timeout
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsExpanded(true);
    }, 300);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    // Add 500ms delay before collapsing
    leaveTimeoutRef.current = setTimeout(() => {
      setIsExpanded(false);
    }, 500);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    touchTimeoutRef.current = setTimeout(() => {
      setIsTouchHolding(true);
      setIsExpanded(true);
    }, 300);
  };

  const handleTouchEnd = () => {
    if (touchTimeoutRef.current) {
      clearTimeout(touchTimeoutRef.current);
    }
    if (!isTouchHolding) {
      onUploadClick();
    }
    setIsTouchHolding(false);
    setIsExpanded(false);
  };

  const handleCenterClick = () => {
    if (!isExpanded) {
      onUploadClick();
    }
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
      if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);
    };
  }, []);

  const radialButtons = [
    { icon: Home, label: 'Dashboard', position: 'top', onClick: () => console.log('Dashboard') },
    { icon: Plus, label: 'Upload', position: 'left', onClick: onUploadClick },
    { icon: Search, label: 'Search', position: 'right', onClick: () => console.log('Search') },
    { icon: User, label: 'Profile', position: 'bottom', onClick: () => console.log('Profile') },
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
    <div className="fixed z-50" style={{ bottom: '108px', right: '108px' }}>
      <div
        className="relative"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Circular Backdrop Overlay */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full -z-10 backdrop-blur-sm"
              style={{ 
                width: '208px', 
                height: '208px',
                backgroundColor: 'rgba(0, 0, 0, 0.05)'
              }}
            />
          )}
        </AnimatePresence>

        {/* Radial Action Buttons */}
        <AnimatePresence>
          {isExpanded && radialButtons.map((button, index) => {
            const pos = getPosition(button.position);
            return (
              <motion.button
                key={button.label}
                initial={{ scale: 0, opacity: 0, x: 0, y: 0 }}
                animate={{ 
                  scale: 1, 
                  opacity: 1, 
                  x: pos.x, 
                  y: pos.y,
                }}
                exit={{ scale: 0, opacity: 0, x: 0, y: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 20,
                  delay: index * 0.05,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  button.onClick();
                  setIsExpanded(false);
                }}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 bg-white rounded-full shadow-lg border border-gray-200 flex items-center justify-center text-gray-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 transition-colors"
                aria-label={button.label}
              >
                <button.icon className="w-5 h-5" />
              </motion.button>
            );
          })}
        </AnimatePresence>

        {/* Center Button */}
        <motion.button
          onClick={handleCenterClick}
          className="relative w-[54px] h-[54px] bg-gray-100 rounded-full shadow-xl flex items-center justify-center text-gray-700 hover:bg-gray-200 transition-colors"
          style={{
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.12), inset 0 2px 4px rgba(255, 255, 255, 0.5)',
          }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Upload document"
        >
          <Plus className="w-6 h-6" />
        </motion.button>
      </div>
    </div>
  );
}