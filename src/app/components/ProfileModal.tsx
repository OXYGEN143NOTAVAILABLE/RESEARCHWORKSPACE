import React, { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Mail, LogOut } from 'lucide-react';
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

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (saving || !nameInput.trim()) return;
    if (nameInput.trim() === currentUser.name) { setEditing(false); return; }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { full_name: nameInput.trim() } });
      if (error) throw error;
      toast.success('Name updated');
      setEditing(false);
    } catch {
      toast.error('Couldn’t update your name. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          aria-modal="true"
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-xl border border-border bg-card p-5 text-foreground shadow-xl"
          onCloseAutoFocus={event => {
            event.preventDefault();
            const trigger = document.querySelector<HTMLButtonElement>('#desktop-workspace-sidebar [data-profile-trigger]');
            const menu = document.querySelector<HTMLButtonElement>('[aria-label="Open workspace navigation"]');
            (trigger?.getClientRects().length ? trigger : menu)?.focus();
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="font-serif text-2xl">My Profile</Dialog.Title>
            <Dialog.Close asChild><button type="button" disabled={saving} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted" aria-label="Close profile"><X className="size-4" aria-hidden="true" /></button></Dialog.Close>
          </div>
          <Dialog.Description className="text-sm text-muted-foreground">View your account and change your display name.</Dialog.Description>
          <div className="flex items-center gap-3">
            <Avatar className="size-12 shrink-0"><AvatarFallback className="bg-accent font-semibold text-accent-foreground">{currentUser.initials}</AvatarFallback></Avatar>
            <div className="min-w-0">
              <p className="wrap-anywhere font-semibold">{currentUser.name}</p>
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Mail className="size-4 shrink-0" aria-hidden="true" /><span className="wrap-anywhere">{currentUser.email}</span></p>
            </div>
          </div>
          {editing ? <form className="space-y-3" onSubmit={handleSave}>
            <label className="block space-y-1 text-sm font-semibold">
              <span>Display name</span>
              <input autoFocus value={nameInput} onChange={event => setNameInput(event.target.value)} maxLength={120} required disabled={saving}
                className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 text-sm" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={saving} onClick={() => setEditing(false)} className="min-h-11 rounded-lg border border-input px-3 text-sm hover:bg-muted">Cancel edit</button>
              <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">{saving ? 'Saving…' : 'Save name'}</button>
            </div>
          </form> : <button type="button" onClick={() => { setNameInput(currentUser.name); setEditing(true); }} className="min-h-11 rounded-lg border border-input px-3 text-sm font-semibold hover:bg-muted">Edit name</button>}
          <div className="border-t border-border pt-3">
            <button type="button" disabled={saving} onClick={() => void signOut()} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-muted">
              <LogOut className="size-4" aria-hidden="true" /> Sign out
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
