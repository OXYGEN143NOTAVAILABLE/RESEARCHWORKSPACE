import React, { useState, useEffect } from 'react';
import { X, Mail, Pencil, Check, Loader2, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Avatar, AvatarFallback } from './ui/avatar';
import { signOut } from '../utils/api';
import { useCurrentUser } from '../context/CurrentUser';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const currentUser = useCurrentUser();
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) { setEditing(false); setNameInput(currentUser.name); }
  }, [isOpen, currentUser.name]);

  async function handleSave() {
    if (!nameInput.trim() || nameInput.trim() === currentUser.name) { setEditing(false); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: nameInput.trim() } });
    setSaving(false);
    if (error) { toast.error('Failed to update name'); } else { toast.success('Name updated'); setEditing(false); }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 z-50"
            style={{ backdropFilter: 'blur(2px)' }}
          />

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
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-full hover:bg-gray-100" aria-label="Close">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Identity */}
              <div className="px-6 pb-6 flex flex-col items-center text-center border-b border-gray-100">
                <Avatar className="w-[72px] h-[72px] mb-4">
                  <AvatarFallback className="bg-indigo-100 text-indigo-700 text-xl font-semibold">
                    {currentUser.initials}
                  </AvatarFallback>
                </Avatar>

                {/* Editable name */}
                {editing ? (
                  <div className="flex items-center gap-2 mb-2 w-full max-w-[220px]">
                    <input
                      autoFocus
                      value={nameInput}
                      onChange={e => setNameInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false); }}
                      className="flex-1 text-sm font-semibold text-gray-900 text-center border-b-2 border-indigo-400 bg-transparent focus:outline-none px-1 py-0.5"
                    />
                    <button onClick={handleSave} disabled={saving} className="text-indigo-600 hover:text-indigo-700 flex-none">
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 mb-1 group">
                    <h3 className="font-semibold text-gray-900">{currentUser.name}</h3>
                    <button
                      onClick={() => { setNameInput(currentUser.name); setEditing(true); }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-gray-600"
                      title="Edit name"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 justify-center text-sm text-gray-500 mt-1">
                  <Mail className="w-3.5 h-3.5 text-gray-400" />
                  <span>{currentUser.email}</span>
                </div>

                {!editing && (
                  <button
                    onClick={() => { setNameInput(currentUser.name); setEditing(true); }}
                    className="mt-4 text-xs text-indigo-600 hover:text-indigo-700 border border-indigo-200 hover:bg-indigo-50 rounded-lg px-3 py-1.5 transition-colors"
                  >
                    Edit name
                  </button>
                )}
              </div>

              {/* Footer actions */}
              <div className="px-6 py-5">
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
