import { createElement } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { RootLayout } from './components/RootLayout';
import { AuthLayout } from './components/AuthLayout';
import { LoginPage } from './components/LoginPage';
import { HomePage } from './components/HomePage';
import { ProjectLibrary } from './components/ProjectLibrary';
import { ReferenceCheckerPage } from './components/ReferenceChecker';
import { commonsRoutes } from './features/commons/routes';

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
      { path: '/login', Component: LoginPage },
      // Protected — RootLayout redirects to /login if no session
      {
        Component: RootLayout,
        children: [
          { path: '/', Component: HomePage },
          { path: '/projects', Component: ProjectLibrary },
          { path: '/join-project', lazy: async () => ({ Component: (await import('./components/ProjectInvitations')).JoinProject }) },
          { path: '/mentions', lazy: async () => ({ Component: (await import('./components/ProjectMentions')).ProjectMentions }) },
          { path: '/projects/import', lazy: async () => ({ Component: (await import('./components/ImportResearchPage')).ImportResearchPage }) },
          { path: '/project/:id', lazy: async () => ({ Component: (await import('./components/ProjectWorkspace')).ProjectWorkspace }) },
          { path: '/project/:id/paper/:sectionId', lazy: async () => ({ Component: (await import('./components/PaperWorkspace')).PaperWorkspace }) },
          { path: '/library', lazy: async () => ({ Component: (await import('./components/PersonalLibrary')).PersonalLibrary }) },
          { path: '/google', lazy: async () => ({ Component: (await import('./components/GoogleWorkspacePage')).GoogleWorkspacePage }) },
          { path: '/reference-checker', Component: ReferenceCheckerPage },
          ...commonsRoutes,
          { path: '*', element: createElement(Navigate, { to: '/projects', replace: true }) },
        ],
      },
    ],
  },
]);
