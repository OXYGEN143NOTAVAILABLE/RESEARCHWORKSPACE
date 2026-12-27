import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/RootLayout';
import { DocumentLibrary } from './components/DocumentLibrary';
import { DocumentViewer } from './components/DocumentViewer';
import { ImageViewer } from './components/ImageViewer';

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    children: [
      { path: '/', Component: DocumentLibrary },
      { path: '/document/:id', Component: DocumentViewer },
      { path: '/image/:id', Component: ImageViewer },
    ],
  },
]);
