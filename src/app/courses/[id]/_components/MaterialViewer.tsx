'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ArrowTopRightOnSquareIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { buttonClasses } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { resolveImageSrc } from '@/app/components/CourseThumb';
import { safeUrl, youtubeId } from './materials';
import type { CourseMaterial } from './types';

function Unavailable({ title, href }: { title: string; href?: string | null }) {
  return (
    <div className="dot-grid flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-line-strong px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink-2">
        <ExclamationTriangleIcon className="h-5 w-5" strokeWidth={1.6} />
      </span>
      <div>
        <p className="font-display text-2xl text-ink">{title}</p>
        <p className="mt-1 text-sm text-muted">
          {href ? 'It can’t be shown here, but you can open it directly.' : 'Ask your instructor to re-upload this lesson.'}
        </p>
      </div>
      {href && <OpenInNewTab href={href} />}
    </div>
  );
}

/** Plain anchor (not next/link) so raw files are never prefetched as routes. */
export function OpenInNewTab({ href, className, label = 'Open in new tab' }: { href: string; className?: string; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn(buttonClasses('outline', 'sm'), className)}>
      {label}
      <ArrowTopRightOnSquareIcon className="h-4 w-4" strokeWidth={1.8} />
    </a>
  );
}

export function MaterialViewer({ material }: { material: CourseMaterial }) {
  const url = safeUrl(material.url);
  const [imageFailed, setImageFailed] = useState(false);

  if (!url) return <Unavailable title="This lesson’s file is missing" />;

  if (material.type === 'youtube') {
    const id = youtubeId(url);
    if (!id) return <Unavailable title="This video link can’t be embedded" href={url} />;
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-night">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
          title={material.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
    );
  }

  if (material.type === 'image') {
    const resolved = resolveImageSrc(url);
    if (!resolved || imageFailed) return <Unavailable title="This image didn’t load" href={url} />;
    return (
      <figure className="overflow-hidden rounded-xl border border-line bg-paper-2">
        <Image
          src={resolved.src}
          alt={material.title}
          width={1600}
          height={1000}
          unoptimized
          onError={() => setImageFailed(true)}
          className="mx-auto h-auto max-h-[75vh] w-auto max-w-full object-contain"
        />
      </figure>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-paper-2">
      <object data={`${url}#view=FitH`} type="application/pdf" aria-label={material.title} className="block h-[72vh] min-h-[440px] w-full">
        <div className="p-3">
          <Unavailable title="Your browser can’t show this PDF inline" href={url} />
        </div>
      </object>
    </div>
  );
}
