import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/RootLayout';
import { HomePage } from './components/HomePage';
import { ProjectLibrary } from './components/ProjectLibrary';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { PaperWorkspace } from './components/PaperWorkspace';
import { PersonalLibrary } from './components/PersonalLibrary';

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    children: [
      { path: '/', Component: HomePage },
      { path: '/projects', Component: ProjectLibrary },
      { path: '/project/:id', Component: ProjectWorkspace },
      { path: '/project/:id/paper/:sectionId', Component: PaperWorkspace },
      { path: '/library', Component: PersonalLibrary },
    ],
  },
]);
