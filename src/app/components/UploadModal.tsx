import React, { useState, useRef } from 'react';
import { X, Upload, File } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function UploadModal({ isOpen, onClose }: UploadModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setSelectedFiles(Array.from(e.dataTransfer.files));
  };
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setSelectedFiles(Array.from(e.target.files));
  };

  const handleUpload = () => {
    setSelectedFiles([]);
    onClose();
  };

  const handleClose = () => {
    setSelectedFiles([]);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col pointer-events-auto">
              {/* Sticky Header */}
              <div className="flex-none flex items-center justify-between px-6 py-5 border-b border-gray-100">
                <h2 className="font-semibold text-gray-800">Upload Document</h2>
                <button
                  onClick={handleClose}
                  className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full hover:bg-gray-100"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div
                className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
                style={{ scrollbarWidth: 'thin', scrollbarColor: '#cbd5e0 transparent' }}
              >
                {/* Drop zone */}
                <div
                  onDragEnter={handleDragEnter}
                  onDragLeave={handleDragLeave}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 bg-gray-50 hover:bg-gray-100 hover:border-gray-300'
                  }`}
                >
                  <Upload
                    className={`w-10 h-10 mx-auto mb-3 ${isDragging ? 'text-blue-500' : 'text-gray-300'}`}
                  />
                  <p className="text-sm font-medium text-gray-700 mb-1">
                    {isDragging ? 'Drop files here' : 'Drag files here or click to browse'}
                  </p>
                  <p className="text-xs text-gray-400">PDF, DOCX, JPG, PNG up to 50 MB</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </div>

                {/* Selected files */}
                {selectedFiles.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                      Selected files
                    </p>
                    <div className="space-y-2">
                      {selectedFiles.map((file, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200"
                        >
                          <File className="w-4 h-4 text-gray-400 flex-none" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-700 truncate">{file.name}</p>
                            <p className="text-xs text-gray-400">
                              {(file.size / 1024).toFixed(1)} KB
                            </p>
                          </div>
                          <button
                            onClick={() =>
                              setSelectedFiles((files) => files.filter((_, idx) => idx !== i))
                            }
                            className="text-gray-400 hover:text-red-500 transition-colors"
                            aria-label="Remove file"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Form fields */}
                <div className="space-y-4">
                  <FormField label="Document Title" required>
                    <input
                      type="text"
                      placeholder="e.g. CS101 Spring 2026 Syllabus"
                      className="input"
                    />
                  </FormField>

                  <FormField label="Description">
                    <textarea
                      placeholder="Brief description of the document…"
                      rows={3}
                      className="input resize-none"
                    />
                  </FormField>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField label="Document Type" required>
                      <select className="input">
                        <option value="">Select type</option>
                        <option>Course Syllabus</option>
                        <option>Lecture Notes</option>
                        <option>Research Paper</option>
                        <option>Assignment Sheet</option>
                        <option>Presentation Slides</option>
                        <option>Infographic</option>
                        <option>Administrative</option>
                      </select>
                    </FormField>

                    <FormField label="Category" required>
                      <select className="input">
                        <option value="">Select category</option>
                        <option>Course Materials</option>
                        <option>Research Papers</option>
                        <option>Administrative</option>
                        <option>Student Resources</option>
                      </select>
                    </FormField>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField label="Academic Year">
                      <select className="input">
                        <option>2025–2026</option>
                        <option>2024–2025</option>
                        <option>2023–2024</option>
                      </select>
                    </FormField>

                    <FormField label="Term">
                      <select className="input">
                        <option>Spring 2026</option>
                        <option>Fall 2025</option>
                        <option>Summer 2025</option>
                        <option>Spring 2025</option>
                      </select>
                    </FormField>
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="flex-none flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100">
                <button
                  onClick={handleClose}
                  className="px-5 py-2 text-sm text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={selectedFiles.length === 0}
                  className="px-5 py-2 text-sm bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Upload
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
        {label}
        {required && <span className="text-blue-500 ml-0.5">*</span>}
      </label>
      {React.cloneElement(children as React.ReactElement, {
        className:
          'w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 text-gray-800 placeholder-gray-400 ' +
          ((children as React.ReactElement).props.className ?? ''),
      })}
    </div>
  );
}
