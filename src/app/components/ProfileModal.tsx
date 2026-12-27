import React from 'react';
import { X, Mail, Building2, Upload, CheckCircle2, Clock, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Badge } from './ui/badge';
import { signOut } from '../utils/api';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const user = {
  name: 'Dr. Sarah Johnson',
  initials: 'SJ',
  role: 'Faculty',
  department: 'Computer Science',
  email: 'sarah.johnson@university.edu',
  stats: { uploads: 8, approved: 5, pending: 2 },
};

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 z-50"
            style={{ backdropFilter: 'blur(2px)' }}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden pointer-events-auto">
              {/* Header */}
              <div className="flex items-center justify-between px-6 pt-5 pb-4">
                <h2 className="font-semibold text-gray-800">My Profile</h2>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-full hover:bg-gray-100"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Identity */}
              <div className="px-6 pb-6 flex flex-col items-center text-center border-b border-gray-100">
                <Avatar className="w-[72px] h-[72px] mb-4">
                  <AvatarFallback className="bg-blue-100 text-blue-700 text-xl font-semibold">
                    {user.initials}
                  </AvatarFallback>
                </Avatar>
                <h3 className="font-semibold text-gray-900 mb-1">{user.name}</h3>
                <Badge variant="secondary" className="mb-4 text-xs">{user.role}</Badge>
                <div className="space-y-1.5 text-sm text-gray-500">
                  <div className="flex items-center gap-2 justify-center">
                    <Building2 className="w-3.5 h-3.5 text-gray-400" />
                    <span>{user.department}</span>
                  </div>
                  <div className="flex items-center gap-2 justify-center">
                    <Mail className="w-3.5 h-3.5 text-gray-400" />
                    <span>{user.email}</span>
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="px-6 py-5 border-b border-gray-100">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-4">
                  Document Activity
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center p-3 bg-gray-50 rounded-xl">
                    <Upload className="w-4 h-4 text-gray-400 mx-auto mb-1.5" />
                    <p className="font-semibold text-gray-900 text-lg leading-none">{user.stats.uploads}</p>
                    <p className="text-[11px] text-gray-500 mt-1">Uploaded</p>
                  </div>
                  <div className="text-center p-3 bg-green-50 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 text-green-500 mx-auto mb-1.5" />
                    <p className="font-semibold text-green-700 text-lg leading-none">{user.stats.approved}</p>
                    <p className="text-[11px] text-green-600 mt-1">Approved</p>
                  </div>
                  <div className="text-center p-3 bg-amber-50 rounded-xl">
                    <Clock className="w-4 h-4 text-amber-500 mx-auto mb-1.5" />
                    <p className="font-semibold text-amber-700 text-lg leading-none">{user.stats.pending}</p>
                    <p className="text-[11px] text-amber-600 mt-1">Pending</p>
                  </div>
                </div>
              </div>

              {/* Footer actions */}
              <div className="px-6 py-5 space-y-2.5">
                <button
                  disabled
                  className="w-full py-2.5 text-sm text-gray-400 border border-gray-200 rounded-xl cursor-not-allowed opacity-50"
                >
                  Edit Profile (Coming Soon)
                </button>
                <button
                  onClick={() => { onClose(); signOut(); }}
                  className="w-full py-2.5 text-sm font-medium text-red-500 hover:bg-red-50 border border-red-100 rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
