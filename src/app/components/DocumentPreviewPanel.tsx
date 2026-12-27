import React, { useState } from 'react';
import { X, ChevronDown, ChevronUp, FileText, Calendar, User as UserIcon, Tag } from 'lucide-react';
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
    uploader: {
      name: string;
      avatar?: string;
    };
    status: string;
    submissionDate: string;
    documentType: string;
    academicYear: string;
    term: string;
    fileInfo: {
      type: string;
      size: string;
    };
    activityLog: Array<{
      date: string;
      action: string;
    }>;
  };
  isOpen: boolean;
  onClose: () => void;
  onViewDocument: () => void;
}

export function DocumentPreviewPanel({ document, isOpen, onClose, onViewDocument }: DocumentPreviewPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: -360, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -360, opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="fixed left-0 top-16 h-[calc(100vh-4rem)] w-[360px] bg-white z-40 flex flex-col overflow-hidden"
          style={{
            borderTopRightRadius: '12px',
            borderBottomRightRadius: '12px',
            boxShadow: '1px 0 3px rgba(0, 0, 0, 0.05), 2px 0 6px rgba(0, 0, 0, 0.03)',
          }}
        >
          {/* Header - Sticky at Top */}
          <div className="flex-none sticky top-0 bg-white p-4 flex items-start justify-between z-10 rounded-tr-[12px]" style={{
            borderBottom: '1px solid rgba(0, 0, 0, 0.06)'
          }}>
            <div className="flex items-start gap-3 flex-1">
              <Avatar className="w-10 h-10 mt-1">
                <AvatarImage src={document.uploader.avatar} />
                <AvatarFallback className="bg-blue-100 text-blue-700">
                  {document.uploader.name.split(' ').map(n => n[0]).join('')}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-1">{document.title}</h3>
                <p className="text-xs text-gray-600">{document.uploader.name}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1"
              aria-label="Close preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#cbd5e0 transparent' }}>
            {/* Collapsed Content - Always Visible */}
            <div className="p-4 space-y-4">
              {/* Document State Block */}
              <div className="space-y-3 pb-4 border-b border-gray-200">
                {/* Status Badge */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Status:</span>
                  <Badge variant={document.status === 'Approved' ? 'default' : 'secondary'}>
                    {document.status}
                  </Badge>
                </div>

                {/* Submission Date */}
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span className="text-xs text-gray-500">Submitted:</span>
                  <span className="text-xs text-gray-700">{document.submissionDate}</span>
                </div>
              </div>

              {/* Expand/Collapse Toggle */}
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-between text-sm text-blue-600 hover:text-blue-700 py-2 transition-colors group"
              >
                <span className="font-medium">{isExpanded ? 'Collapse details' : 'Show more details'}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${isExpanded ? 'rotate-180' : 'rotate-0'}`} />
              </button>
            </div>

            {/* Expanded Content - Conditional */}
            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-24 space-y-5 border-t border-gray-100 pt-4">
                    {/* Description */}
                    <div>
                      <h4 className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-2">Description</h4>
                      <p className="text-sm text-gray-800 leading-relaxed">{document.description}</p>
                    </div>

                    {/* Document Type */}
                    <div>
                      <h4 className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-2">Document Type</h4>
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-gray-800">{document.documentType}</span>
                      </div>
                    </div>

                    {/* Academic Info */}
                    <div>
                      <h4 className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-2">Academic Period</h4>
                      <div className="space-y-1.5">
                        <p className="text-sm text-gray-800"><span className="text-gray-500 text-xs">Year:</span> {document.academicYear}</p>
                        <p className="text-sm text-gray-800"><span className="text-gray-500 text-xs">Term:</span> {document.term}</p>
                      </div>
                    </div>

                    {/* File Information */}
                    <div>
                      <h4 className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-2">File Information</h4>
                      <div className="space-y-1.5">
                        <p className="text-sm text-gray-800"><span className="text-gray-500 text-xs">Type:</span> {document.fileInfo.type}</p>
                        <p className="text-sm text-gray-800"><span className="text-gray-500 text-xs">Size:</span> {document.fileInfo.size}</p>
                      </div>
                    </div>

                    {/* Activity Log */}
                    <div className="pt-1">
                      <button
                        onClick={() => setShowActivityLog(!showActivityLog)}
                        className="flex items-center justify-between w-full text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-3 hover:text-gray-600 transition-colors group"
                      >
                        <div className="flex items-center gap-2">
                          <span>Activity Log</span>
                          <span className="text-[10px] normal-case text-gray-400 font-normal group-hover:text-gray-500">
                            {showActivityLog ? '' : 'View history'}
                          </span>
                        </div>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ${showActivityLog ? 'rotate-180' : 'rotate-0'}`} />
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
                            {document.activityLog.map((log, index) => (
                              <div key={index} className="text-xs pl-3 border-l-2 border-gray-200 py-1">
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

          {/* View Document Button - Sticky at Bottom */}
          <div className="flex-none sticky bottom-0 bg-white p-4 rounded-br-[12px]" style={{
            borderTop: '1px solid rgba(0, 0, 0, 0.06)'
          }}>
            <Button
              onClick={onViewDocument}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              <FileText className="w-4 h-4 mr-2" />
              View Document
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}