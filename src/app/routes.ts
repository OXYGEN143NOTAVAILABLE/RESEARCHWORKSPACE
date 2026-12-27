import { createBrowserRouter } from 'react-router';
import { DocumentLibrary } from './components/DocumentLibrary';
import { DocumentViewer } from './components/DocumentViewer';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: DocumentLibrary,
  },
  {
    path: '/document/:id',
    Component: DocumentViewer,
  },
]);
