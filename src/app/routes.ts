import { createElement } from 'react';
import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/RootLayout';
import { AuthLayout } from './components/AuthLayout';
import { LoginPage } from './components/LoginPage';
import { HomePage } from './components/HomePage';
import { ProjectLibrary } from './components/ProjectLibrary';
import { ReferenceCheckerPage } from './components/ReferenceChecker';
import { commonsRoutes } from './features/commons/routes';
import { demoPath, isDemoWorkspace } from './features/demo/mode';

function WorkspaceLoading() {
  return createElement('p', { role: 'status', className: 'mx-auto max-w-lg p-6 text-sm text-muted-foreground' }, 'Loading workspace…');
}

export const router = createBrowserRouter([
  // Auth wrapper — provides AuthProvider to every route
  {
    Component: AuthLayout,
    HydrateFallback: WorkspaceLoading,
    children: [
      // Public
      ...(!isDemoWorkspace ? [{ path: '/login', Component: LoginPage }] : []),
      // Protected — RootLayout redirects to /login if no session
      {
        Component: RootLayout,
        children: [
          { path: '/', Component: HomePage },
          { path: '/projects', Component: ProjectLibrary },
          { path: '/projects/import', lazy: async () => ({ Component: (await import('./components/ImportResearchPage')).ImportResearchPage }) },
          { path: '/project/:id', lazy: async () => ({ Component: (await import('./components/ProjectWorkspace')).ProjectWorkspace }) },
          { path: '/project/:id/paper/:sectionId', lazy: async () => ({ Component: (await import('./components/PaperWorkspace')).PaperWorkspace }) },
          { path: '/library', lazy: async () => ({ Component: (await import('./components/PersonalLibrary')).PersonalLibrary }) },
          { path: '/reference-checker', Component: ReferenceCheckerPage },
          ...(!isDemoWorkspace ? commonsRoutes : []),
        ],
      },
    ],
  },
], { basename: isDemoWorkspace ? demoPath : '/' });
