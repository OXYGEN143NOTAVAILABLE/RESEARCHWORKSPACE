import React from 'react';
import { Outlet } from 'react-router';
import { Toaster } from './ui/sonner';
import { Sidebar } from './Sidebar';

export function RootLayout() {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 min-w-0 ml-56">
        <Outlet />
      </div>
      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
}
