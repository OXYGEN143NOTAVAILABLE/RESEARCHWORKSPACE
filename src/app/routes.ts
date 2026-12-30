import { createElement } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { RootLayout } from './components/RootLayout';
import { AuthLayout } from './components/AuthLayout';
import { LoginPage } from './components/LoginPage';
import { HomePage } from './components/HomePage';
import { ProjectLibrary } from './components/ProjectLibrary';
import { ReferenceCheckerPage } from './components/ReferenceChecker';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { lazyRoute } from './utils/chunkRecovery';
import { commonsRoutes } from './features/commons/routes';

function WorkspaceLoading() {
  return createElement('p', { role: 'status', className: 'mx-auto max-w-lg p-6 text-sm text-muted-foreground' }, 'Loading workspace…');
}

export const router = createBrowserRouter([
  // Auth wrapper — provides AuthProvider to every route
  {
    Component: AuthLayout,
    ErrorBoundary: RouteErrorBoundary,
    HydrateFallback: WorkspaceLoading,
    children: [
      // Public
      { path: '/login', Component: LoginPage },
      // Protected — RootLayout redirects to /login if no session
      {
        Component: RootLayout,
        ErrorBoundary: RouteErrorBoundary,
        children: [
          { path: '/', Component: HomePage },
          { path: '/projects', Component: ProjectLibrary },
          { path: '/join-project', lazy: lazyRoute(() => import('./components/ProjectInvitations'), m => m.JoinProject) },
          { path: '/mentions', lazy: lazyRoute(() => import('./components/ProjectMentions'), m => m.ProjectMentions) },
          { path: '/projects/import', lazy: lazyRoute(() => import('./components/ImportResearchPage'), m => m.ImportResearchPage) },
          { path: '/project/:id', lazy: lazyRoute(() => import('./components/ProjectWorkspace'), m => m.ProjectWorkspace) },
          { path: '/project/:id/paper/:sectionId', lazy: lazyRoute(() => import('./components/PaperWorkspace'), m => m.PaperWorkspace) },
          { path: '/library', lazy: lazyRoute(() => import('./components/PersonalLibrary'), m => m.PersonalLibrary) },
          { path: '/reference-checker', Component: ReferenceCheckerPage },
          ...commonsRoutes,
          { path: '*', element: createElement(Navigate, { to: '/projects', replace: true }) },
        ],
      },
    ],
  },
]);
