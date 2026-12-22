import type { CSSProperties } from 'react';

/**
 * Start delay for the CSS `animate-fade-up` utility. Above-the-fold hero
 * content animates with CSS (it runs on first paint) rather than <Reveal>,
 * which keeps elements at opacity 0 until the client bundle hydrates.
 */
export const fadeDelay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });
