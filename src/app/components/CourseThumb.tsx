'use client';

import Image from 'next/image';
import { useState } from 'react';
import { cn } from '../lib/cn';

/**
 * Normalises a stored thumbnail path so next/image never throws:
 * relative paths get a leading slash; absolute URLs are returned as-is and
 * flagged so hosts that aren't in next.config `images.remotePatterns` are
 * rendered unoptimised instead of crashing the page.
 */
export function resolveImageSrc(src?: string | null): { src: string; unoptimized: boolean } | null {
  if (!src || typeof src !== 'string') return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    const optimisable = /\.public\.blob\.vercel-storage\.com$/i.test(safeHost(trimmed));
    return { src: trimmed, unoptimized: !optimisable };
  }
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return { src: trimmed, unoptimized: true };
  return { src: trimmed.startsWith('/') ? trimmed : `/${trimmed}`, unoptimized: false };
}

function safeHost(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

/**
 * Course cover image with a typographic fallback when missing or broken.
 * `size="sm"` is for small list thumbnails (centred initial, no label).
 * `decorative` hides the image from screen readers when the title is
 * already printed next to it.
 */
export function CourseThumb({
  src,
  title,
  category,
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  priority,
  size = 'md',
  decorative = false,
  className,
  imgClassName,
}: {
  src?: string | null;
  title: string;
  category?: string;
  sizes?: string;
  priority?: boolean;
  size?: 'sm' | 'md';
  decorative?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  // Remember which src failed, so replacing a broken image shows the new one.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolved = resolveImageSrc(src);
  const failed = resolved !== null && failedSrc === resolved.src;
  const initial = title.trim().charAt(0).toUpperCase() || '·';

  return (
    <div className={cn('relative overflow-hidden bg-paper-2', className)} aria-hidden={decorative || undefined}>
      {resolved && !failed ? (
        <Image
          src={resolved.src}
          alt={decorative ? '' : title}
          fill
          sizes={size === 'sm' ? '128px' : sizes}
          priority={priority}
          unoptimized={resolved.unoptimized}
          onError={() => setFailedSrc(resolved.src)}
          className={cn('object-cover', imgClassName)}
        />
      ) : size === 'sm' ? (
        <div className="dot-grid absolute inset-0 flex items-center justify-center">
          <span className="font-display text-2xl italic leading-none text-ink/80">{initial}</span>
        </div>
      ) : (
        <div className="dot-grid absolute inset-0 flex flex-col justify-between p-4">
          <span className="eyebrow text-muted">{category || 'Course'}</span>
          <span className="font-display text-[44px] italic leading-none text-ink/80">{initial}</span>
        </div>
      )}
    </div>
  );
}
