import { MediaQuery } from 'svelte/reactivity';

/**
 * Desktop layout (sidebar, tables, always-visible checkboxes) from 1024px up;
 * below that the touch-first phone/tablet layout. Matches Tailwind's `lg`.
 */
export const desktop = new MediaQuery('(min-width: 1024px)');
