import React, { useState } from 'react';
import { X, Plus, UserPlus, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: { title: string; description: string; field: string; members: string[] }) => void;
}

const FIELDS = [
  'Computer Science',
  'Biology',
  'Psychology',
  'Engineering',
  'Environmental Science',
  'Education',
  'Medicine',
  'Business',
  'Social Sciences',
  'Other',
];

const defaultForm = { title: '', description: '', field: '', invite: '' };

export function CreateProjectModal({ isOpen, onClose, onCreate }: CreateProjectModalProps) {
  const [form, setForm] = useState(defaultForm);
  const [members, setMembers] = useState<string[]>([]);

  const set = (k: keyof typeof defaultForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }));

  const addMember = () => {
    const email = form.invite.trim();
    if (!email || members.includes(email)) return;
    setMembers(m => [...m, email]);
    setForm(f => ({ ...f, invite: '' }));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); addMember(); }
  };

  const handleCreate = () => {
    onCreate({ title: form.title, description: form.description, field: form.field, members });
    setForm(defaultForm);
    setMembers([]);
    onClose();
  };

  const handleClose = () => {
    setForm(defaultForm);
    setMembers([]);
    onClose();
  };

  const canCreate = form.title.trim() !== '' && form.field !== '';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 z-50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full flex flex-col pointer-events-auto">

              {/* Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-none">
                <h2 className="font-semibold text-gray-800">New Research Project</h2>
                <button
                  onClick={handleClose}
                  className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-full hover:bg-gray-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div
                className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
                style={{ scrollbarWidth: 'thin', scrollbarColor: '#cbd5e0 transparent' }}
              >
                {/* Title */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
                    Project Title <span className="text-blue-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={set('title')}
                    placeholder="e.g. Smart Parking System Using IoT"
                    className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                {/* Field */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
                    Research Field <span className="text-blue-500">*</span>
                  </label>
                  <select
                    value={form.field}
                    onChange={set('field')}
                    className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
                  >
                    <option value="">Select a field</option>
                    {FIELDS.map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
                    Description
                  </label>
                  <textarea
                    value={form.description}
                    onChange={set('description')}
                    placeholder="Brief overview of what your research is about…"
                    rows={3}
                    className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  />
                </div>

                {/* Invite members */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
                    Invite Members
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.invite}
                      onChange={set('invite')}
                      onKeyDown={handleKeyDown}
                      placeholder="Student ID or email"
                      className="flex-1 px-3 py-2.5 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <button
                      onClick={addMember}
                      disabled={!form.invite.trim()}
                      className="px-3 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Invited list */}
                  {members.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {members.map(m => (
                        <div key={m} className="flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl">
                          <span className="text-sm text-gray-700">{m}</span>
                          <button
                            onClick={() => setMembers(ms => ms.filter(x => x !== m))}
                            className="text-gray-400 hover:text-red-500 transition-colors p-1 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-gray-400 mt-1.5">Press Enter to add. Invites are sent after creation.</p>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 flex-none">
                <p className="text-xs text-gray-400">
                  {canCreate ? `${members.length > 0 ? `${members.length} member${members.length > 1 ? 's' : ''} invited` : 'You will be the leader'}` : 'Fill in required fields'}
                </p>
                <div className="flex items-center gap-3">
                  <button onClick={handleClose} className="px-4 py-2.5 text-sm text-gray-500 hover:text-gray-700 transition-colors">
                    Cancel
                  </button>
                  <button
                    onClick={handleCreate}
                    disabled={!canCreate}
                    className="px-6 py-2.5 text-sm font-medium bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                  >
                    Create Project
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
