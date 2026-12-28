import type { RouteObject } from 'react-router';

export const commonsRoutes: RouteObject[] = [
  { path: '/commons', lazy: async () => ({ Component: (await import('./CommonsPage')).CommonsPage }) },
  { path: '/commons/publish', lazy: async () => ({ Component: (await import('./PublishPage')).PublishPage }) },
  { path: '/commons/:publicationId', lazy: async () => ({ Component: (await import('./PublicationPage')).PublicationPage }) },
  { path: '/commons/:publicationId/edit', lazy: async () => ({ Component: (await import('./PublishPage')).PublishPage }) },
];
