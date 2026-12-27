import React, { useState } from 'react';
import { TopNav } from './components/TopNav';
import { RadialActionButton } from './components/RadialActionButton';
import { UploadModal } from './components/UploadModal';
import { RouterProvider } from 'react-router';
import { router } from './routes';

export default function App() {
  return <RouterProvider router={router} />;
}