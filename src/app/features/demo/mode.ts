export const demoPath = '/demo';
export const isDemoWorkspace = typeof window !== 'undefined' && /^\/demo(?:\/|$)/.test(window.location.pathname);
export const demoOwner = { id: 'demo-researcher', name: 'Maya Chen', initials: 'MC' };
