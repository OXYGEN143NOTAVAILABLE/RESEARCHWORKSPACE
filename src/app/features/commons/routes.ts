import type { RouteObject } from 'react-router';
import { lazyRoute } from '../../utils/chunkRecovery';

export const commonsRoutes: RouteObject[] = [
  { path: '/commons', lazy: lazyRoute(() => import('./CommonsPage'), m => m.CommonsPage) },
  { path: '/commons/publish', lazy: lazyRoute(() => import('./PublishPage'), m => m.PublishPage) },
  { path: '/commons/:publicationId', lazy: lazyRoute(() => import('./PublicationPage'), m => m.PublicationPage) },
  { path: '/commons/:publicationId/edit', lazy: lazyRoute(() => import('./PublishPage'), m => m.PublishPage) },
];
