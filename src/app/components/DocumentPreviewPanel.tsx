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
          className="fixed left-0 top-16 h-[calc(100vh-4rem)] w-[360px] bg-white z-40 overflow-y-auto"
          style={{
            borderTopRightRadius: '12px',
            borderBottomRightRadius: '12px',
            boxShadow: '4px 0 12px rgba(0, 0, 0, 0.08), 8px 0 24px rgba(0, 0, 0, 0.06)',
          }}
        >
          {/* Header - Always Visible */}
          <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-start justify-between">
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

          {/* Collapsed Content - Always Visible */}
          <div className="p-4 space-y-3">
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

            {/* Expand/Collapse Toggle */}
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="w-full flex items-center justify-between text-sm text-blue-600 hover:text-blue-700 py-2 border-t border-gray-100 mt-4 pt-4"
            >
              <span className="font-medium">{isExpanded ? 'Show less' : 'Show more details'}</span>
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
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
                <div className="px-4 pb-4 space-y-4 border-t border-gray-100 pt-4">
                  {/* Description */}
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 mb-2">Description</h4>
                    <p className="text-sm text-gray-700 leading-relaxed">{document.description}</p>
                  </div>

                  {/* Document Type */}
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 mb-2">Document Type</h4>
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4 text-gray-400" />
                      <span className="text-sm text-gray-700">{document.documentType}</span>
                    </div>
                  </div>

                  {/* Academic Info */}
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 mb-2">Academic Period</h4>
                    <div className="space-y-1">
                      <p className="text-sm text-gray-700">Year: {document.academicYear}</p>
                      <p className="text-sm text-gray-700">Term: {document.term}</p>
                    </div>
                  </div>

                  {/* File Information */}
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 mb-2">File Information</h4>
                    <div className="space-y-1">
                      <p className="text-sm text-gray-700">Type: {document.fileInfo.type}</p>
                      <p className="text-sm text-gray-700">Size: {document.fileInfo.size}</p>
                    </div>
                  </div>

                  {/* Activity Log */}
                  <div>
                    <button
                      onClick={() => setShowActivityLog(!showActivityLog)}
                      className="flex items-center justify-between w-full text-xs font-medium text-gray-500 mb-2 hover:text-gray-700"
                    >
                      <span>Activity Log</span>
                      {showActivityLog ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                    <AnimatePresence>
                      {showActivityLog && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden space-y-2"
                        >
                          {document.activityLog.map((log, index) => (
                            <div key={index} className="text-xs text-gray-600 pl-3 border-l-2 border-gray-200">
                              <p className="font-medium text-gray-700">{log.action}</p>
                              <p className="text-gray-500">{log.date}</p>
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

          {/* View Document Button - Sticky at Bottom */}
          <div className="sticky bottom-0 bg-white border-t border-gray-200 p-4">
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