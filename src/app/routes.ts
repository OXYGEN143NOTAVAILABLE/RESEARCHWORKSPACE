import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/RootLayout';
import { ProjectLibrary } from './components/ProjectLibrary';
import { DocumentViewer } from './components/DocumentViewer';
import { ImageViewer } from './components/ImageViewer';

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    children: [
      { path: '/', Component: ProjectLibrary },
      { path: '/document/:id', Component: DocumentViewer },
      { path: '/image/:id', Component: ImageViewer },
    ],
  },
]);
