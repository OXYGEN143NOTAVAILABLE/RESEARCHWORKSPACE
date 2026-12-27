import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/RootLayout';
import { AuthLayout } from './components/AuthLayout';
import { LoginPage } from './components/LoginPage';
import { HomePage } from './components/HomePage';
import { ProjectLibrary } from './components/ProjectLibrary';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { PaperWorkspace } from './components/PaperWorkspace';
import { PersonalLibrary } from './components/PersonalLibrary';
import { ReferenceCheckerPage } from './components/ReferenceChecker';

export const router = createBrowserRouter([
  // Auth wrapper — provides AuthProvider to every route
  {
    Component: AuthLayout,
    children: [
      // Public
      { path: '/login', Component: LoginPage },
      // Protected — RootLayout redirects to /login if no session
      {
        Component: RootLayout,
        children: [
          { path: '/', Component: HomePage },
          { path: '/projects', Component: ProjectLibrary },
          { path: '/project/:id', Component: ProjectWorkspace },
          { path: '/project/:id/paper/:sectionId', Component: PaperWorkspace },
          { path: '/library', Component: PersonalLibrary },
          { path: '/reference-checker', Component: ReferenceCheckerPage },
        ],
      },
    ],
  },
]);
