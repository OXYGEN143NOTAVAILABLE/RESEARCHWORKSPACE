import React, { useState } from 'react';
import { X, ChevronDown, FileText, Calendar, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Badge } from './ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';

interface DocumentPreviewPanelProps {
  document: {
    id: number;
    title: string;
    description: string;
    type: 'pdf' | 'image';
    uploader: { name: string; avatar?: string };
    status: string;
    submissionDate: string;
    documentType: string;
    academicYear: string;
    term: string;
    fileInfo: { type: string; size: string };
    activityLog: Array<{ date: string; action: string }>;
  };
  isOpen: boolean;
  onClose: () => void;
  onViewDocument: () => void;
  isMobile?: boolean;
}

export function DocumentPreviewPanel({
  document,
  isOpen,
  onClose,
  onViewDocument,
  isMobile = false,
}: DocumentPreviewPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);

  const mobileStyles = {
    className:
      'fixed bottom-0 left-0 right-0 bg-white z-40 flex flex-col overflow-hidden',
    style: {
      height: '72vh',
      borderTopLeftRadius: '16px',
      borderTopRightRadius: '16px',
      boxShadow: '0 -4px 24px rgba(0,0,0,0.12)',
    },
    initial: { y: '100%', opacity: 0 },
    animate: { y: 0, opacity: 1 },
    exit: { y: '100%', opacity: 0 },
  };

  const desktopStyles = {
    className:
      'fixed left-0 top-16 h-[calc(100vh-4rem)] w-[360px] bg-white z-40 flex flex-col overflow-hidden',
    style: {
      borderTopRightRadius: '12px',
      borderBottomRightRadius: '12px',
      boxShadow: '1px 0 3px rgba(0,0,0,0.05), 2px 0 6px rgba(0,0,0,0.03)',
    },
    initial: { x: -360, opacity: 0 },
    animate: { x: 0, opacity: 1 },
    exit: { x: -360, opacity: 0 },
  };

  const s = isMobile ? mobileStyles : desktopStyles;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Mobile backdrop */}
          {isMobile && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/30 z-30"
            />
          )}

          <motion.div
            initial={s.initial}
            animate={s.animate}
            exit={s.exit}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className={s.className}
            style={s.style}
          >
            {/* Mobile drag handle */}
            {isMobile && (
              <div className="flex justify-center pt-3 pb-1 flex-none">
                <div className="w-10 h-1 bg-gray-200 rounded-full" />
              </div>
            )}

            {/* Header */}
            <div
              className="flex-none bg-white p-4 flex items-start justify-between z-10"
              style={{
                borderBottom: '1px solid rgba(0,0,0,0.06)',
                borderTopRightRadius: isMobile ? 0 : '12px',
              }}
            >
              <div className="flex items-start gap-3 flex-1">
                <Avatar className="w-10 h-10 mt-0.5">
                  <AvatarImage src={document.uploader.avatar} />
                  <AvatarFallback className="bg-blue-100 text-blue-700">
                    {document.uploader.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-0.5 line-clamp-2">
                    {document.title}
                  </h3>
                  <p className="text-xs text-gray-500">{document.uploader.name}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-full hover:bg-gray-100 flex-none"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable content */}
            <div
              className="flex-1 overflow-y-auto"
              style={{ scrollbarWidth: 'thin', scrollbarColor: '#cbd5e0 transparent' }}
            >
              <div className="p-4 space-y-4">
                {/* Document state block */}
                <div className="space-y-3 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">Status</span>
                    <Badge
                      variant={document.status === 'Approved' ? 'default' : 'secondary'}
                    >
                      {document.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-xs text-gray-400">Submitted:</span>
                    <span className="text-xs text-gray-700">{document.submissionDate}</span>
                  </div>
                </div>

                {/* Expand toggle */}
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="w-full flex items-center justify-between text-sm text-blue-600 hover:text-blue-700 py-1 transition-colors"
                >
                  <span className="font-medium text-sm">
                    {isExpanded ? 'Collapse details' : 'Show more details'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              {/* Expanded content */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-24 space-y-5 border-t border-gray-100 pt-4">
                      {/* Description */}
                      <div>
                        <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
                          Description
                        </h4>
                        <p className="text-sm text-gray-800 leading-relaxed">
                          {document.description}
                        </p>
                      </div>

                      {/* Document type */}
                      <div>
                        <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
                          Document Type
                        </h4>
                        <div className="flex items-center gap-2">
                          <Tag className="w-3.5 h-3.5 text-gray-400" />
                          <span className="text-sm text-gray-800">{document.documentType}</span>
                        </div>
                      </div>

                      {/* Academic period */}
                      <div>
                        <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
                          Academic Period
                        </h4>
                        <div className="space-y-1">
                          <p className="text-sm text-gray-800">
                            <span className="text-xs text-gray-400">Year: </span>
                            {document.academicYear}
                          </p>
                          <p className="text-sm text-gray-800">
                            <span className="text-xs text-gray-400">Term: </span>
                            {document.term}
                          </p>
                        </div>
                      </div>

                      {/* File info */}
                      <div>
                        <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
                          File Information
                        </h4>
                        <div className="space-y-1">
                          <p className="text-sm text-gray-800">
                            <span className="text-xs text-gray-400">Type: </span>
                            {document.fileInfo.type}
                          </p>
                          <p className="text-sm text-gray-800">
                            <span className="text-xs text-gray-400">Size: </span>
                            {document.fileInfo.size}
                          </p>
                        </div>
                      </div>

                      {/* Activity log */}
                      <div className="pt-1">
                        <button
                          onClick={() => setShowActivityLog(!showActivityLog)}
                          className="flex items-center justify-between w-full text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-3 hover:text-gray-600 transition-colors group"
                        >
                          <div className="flex items-center gap-2">
                            <span>Activity Log</span>
                            {!showActivityLog && (
                              <span className="text-[10px] normal-case text-gray-400 font-normal group-hover:text-gray-500">
                                View history
                              </span>
                            )}
                          </div>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-300 ${showActivityLog ? 'rotate-180' : ''}`}
                          />
                        </button>
                        <AnimatePresence>
                          {showActivityLog && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden space-y-3"
                            >
                              {document.activityLog.map((log, i) => (
                                <div
                                  key={i}
                                  className="text-xs pl-3 border-l-2 border-gray-200 py-1"
                                >
                                  <p className="font-medium text-gray-800 mb-0.5">{log.action}</p>
                                  <p className="text-[11px] text-gray-400">{log.date}</p>
                                </div>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div
              className="flex-none bg-white px-4 py-4"
              style={{
                borderTop: '1px solid rgba(0,0,0,0.06)',
                borderBottomRightRadius: isMobile ? 0 : '12px',
              }}
            >
              <Button
                onClick={onViewDocument}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
              >
                <FileText className="w-4 h-4 mr-2" />
                View Document
              </Button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
