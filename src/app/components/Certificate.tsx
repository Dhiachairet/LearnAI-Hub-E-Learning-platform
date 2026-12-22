'use client';

import { forwardRef, useCallback, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDownTrayIcon, PrinterIcon, ShareIcon } from '@heroicons/react/24/outline';
import { cn } from '../lib/cn';
import { Button, Modal, Notice } from './ui';

export interface CertificateData {
  _id?: string;
  certificateId: string;
  studentName: string;
  courseName: string;
  instructorName: string;
  issueDate: string;
  completionDate: string;
  metadata?: {
    level?: string;
    category?: string;
    quizScore?: number;
    quizTotal?: number;
  };
}

// The sheet is laid out at A4 landscape (96 dpi) and scaled to fit on screen.
// Everything inside it uses inline hex colours: html2canvas cannot parse the
// oklab/color-mix values Tailwind v4 produces for opacity modifiers.
const SHEET_W = 1122;
const SHEET_H = 793;

const C = {
  paper: '#ffffff',
  ink: '#0e1b33',
  ink2: '#2c3a55',
  muted: '#56637c',
  faint: '#7f8ba1',
  line: '#dce2ec',
  lineStrong: '#c3ccda',
  brand: '#ffc629',
  brandFg: '#0e1b33',
};
const SERIF = 'var(--font-instrument-serif), "Iowan Old Style", Georgia, serif';
const SANS = 'var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif';
const MONO = 'var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, monospace';

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function capitalise(value?: string) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
}

function metaLine(certificate: CertificateData) {
  const { level, category, quizScore, quizTotal } = certificate.metadata ?? {};
  const parts = [capitalise(level), category];
  if (typeof quizScore === 'number' && quizTotal) {
    parts.push(`Final quiz ${quizScore}/${quizTotal} (${Math.round((quizScore / quizTotal) * 100)}%)`);
  }
  return parts.filter(Boolean).join('   ·   ');
}

/** Font size that keeps long names and titles on one or two lines. */
function fitSize(text: string, sizes: [number, number][], fallback: number) {
  for (const [maxLength, size] of sizes) if (text.length <= maxLength) return size;
  return fallback;
}

const label: CSSProperties = {
  fontFamily: MONO,
  fontSize: 10.5,
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  color: C.muted,
};

function Seal({ size = 120 }: { size?: number }) {
  const pathId = `seal-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const r = 43;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <defs>
        <path id={pathId} d={`M60,60 m-${r},0 a${r},${r} 0 1,1 ${r * 2},0 a${r},${r} 0 1,1 -${r * 2},0`} />
      </defs>
      <circle cx="60" cy="60" r="58" fill={C.brand} />
      <circle cx="60" cy="60" r="53" fill="none" stroke={C.brandFg} strokeWidth="1" />
      <circle cx="60" cy="60" r="33" fill="none" stroke={C.brandFg} strokeWidth="1" />
      <text fill={C.brandFg} fontFamily="ui-monospace, Menlo, Consolas, monospace" fontSize="8.4" letterSpacing="1.6">
        <textPath href={`#${pathId}`} textLength={2 * Math.PI * r - 6} lengthAdjust="spacing">
          LEARNAI HUB · CERTIFIED COMPLETION ·
        </textPath>
      </text>
      <g stroke={C.brandFg} strokeWidth="3.2" strokeLinecap="round">
        <path d="M60 45v30" />
        <path d="m47 52.5 26 15" />
        <path d="m47 67.5 26-15" />
      </g>
    </svg>
  );
}

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <rect width="32" height="32" rx="9" fill={C.brand} />
      <g stroke={C.brandFg} strokeWidth="2.6" strokeLinecap="round">
        <path d="M16 8.5v15" />
        <path d="m9.5 12.25 13 7.5" />
        <path d="m9.5 19.75 13-7.5" />
      </g>
    </svg>
  );
}

/** The printable certificate itself, at its native A4 size. */
export const CertificateSheet = forwardRef<HTMLDivElement, { certificate: CertificateData; style?: CSSProperties }>(
  function CertificateSheet({ certificate, style }, ref) {
    const nameSize = fitSize(certificate.studentName, [[18, 84], [26, 70], [34, 58]], 48);
    const courseSize = fitSize(certificate.courseName, [[28, 42], [48, 36], [72, 30]], 26);
    const meta = metaLine(certificate);

    return (
      <div
        ref={ref}
        style={{
          position: 'relative',
          width: SHEET_W,
          height: SHEET_H,
          background: C.paper,
          color: C.ink,
          fontFamily: SANS,
          overflow: 'hidden',
          ...style,
        }}
      >
        <div style={{ position: 'absolute', inset: 22, border: `1px solid ${C.ink}` }} />
        <div style={{ position: 'absolute', inset: 28, border: `1px solid ${C.lineStrong}` }} />

        <div
          style={{
            position: 'absolute',
            inset: 28,
            padding: '40px 60px 44px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Mark />
              <span style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em', color: C.ink }}>
                LearnAI{' '}
                <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 20 }}>Hub</span>
              </span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={label}>Certificate no.</div>
              <div style={{ fontFamily: MONO, fontSize: 13, color: C.ink, marginTop: 6, letterSpacing: '0.04em' }}>
                {certificate.certificateId}
              </div>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
            }}
          >
            <div style={{ ...label, fontSize: 12, letterSpacing: '0.32em', color: C.ink2 }}>Certificate of completion</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18 }}>
              <span style={{ width: 56, height: 1, background: C.lineStrong }} />
              <span style={{ width: 7, height: 7, borderRadius: 999, background: C.brand, border: `1px solid ${C.ink}` }} />
              <span style={{ width: 56, height: 1, background: C.lineStrong }} />
            </div>
            <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 22, color: C.muted, marginTop: 26 }}>
              This certifies that
            </div>
            <div
              style={{
                fontFamily: SERIF,
                fontSize: nameSize,
                // Natural line height: html2canvas mis-places glyphs when it is tighter.
                lineHeight: 1.2,
                letterSpacing: '-0.02em',
                color: C.ink,
                marginTop: 4,
                maxWidth: 900,
              }}
            >
              {certificate.studentName}
            </div>
            <div style={{ width: 420, height: 1, background: C.ink, marginTop: 12 }} />
            <div style={{ fontSize: 15, color: C.muted, marginTop: 22 }}>has successfully completed the course</div>
            <div
              style={{
                fontFamily: SERIF,
                fontStyle: 'italic',
                fontSize: courseSize,
                lineHeight: 1.2,
                color: C.ink,
                marginTop: 10,
                maxWidth: 820,
              }}
            >
              {certificate.courseName}
            </div>
            {meta && <div style={{ ...label, marginTop: 20, letterSpacing: '0.16em' }}>{meta}</div>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'end', gap: 32 }}>
            <div>
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 26,
                  lineHeight: 1.25,
                  color: C.ink,
                  paddingBottom: 10,
                  borderBottom: `1px solid ${C.ink}`,
                  maxWidth: 300,
                }}
              >
                {certificate.instructorName}
              </div>
              <div style={{ ...label, marginTop: 10 }}>Instructor</div>
            </div>
            <Seal />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <div
                style={{
                  fontFamily: SERIF,
                  fontSize: 26,
                  lineHeight: 1.25,
                  color: C.ink,
                  paddingBottom: 10,
                  borderBottom: `1px solid ${C.ink}`,
                  minWidth: 240,
                  textAlign: 'right',
                }}
              >
                {formatDate(certificate.completionDate)}
              </div>
              <div style={{ ...label, marginTop: 10 }}>Date of completion</div>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

/** Scales the fixed-size sheet down to the available width. */
function ScaledSheet({ certificate, sheetRef }: { certificate: CertificateData; sheetRef: React.Ref<HTMLDivElement> }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setScale(Math.min(1, box.clientWidth / SHEET_W));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="w-full">
      <div className="relative mx-auto overflow-hidden" style={{ width: SHEET_W * scale, height: SHEET_H * scale }}>
        <CertificateSheet
          ref={sheetRef}
          certificate={certificate}
          style={{ position: 'absolute', left: 0, top: 0, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        />
      </div>
    </div>
  );
}

/**
 * Rasterises a (possibly scaled) certificate sheet with html2canvas.
 *
 * html2canvas finds each font's baseline by placing a 1×1 <img> after some
 * sample text in a hidden div on <body>. Tailwind's preflight makes every img
 * `display: block`, which pushes the probe onto its own line and makes all
 * text render ~0.5em too low — so the probe is forced inline while capturing.
 */
export async function renderCertificateCanvas(node: HTMLElement, scale = 2) {
  const { default: html2canvas } = await import('html2canvas');
  if (document.fonts?.ready) await document.fonts.ready;
  const probeFix = document.createElement('style');
  probeFix.textContent =
    'body > div[style*="visibility: hidden"][style*="white-space: nowrap"] > img { display: inline !important; }';
  document.head.appendChild(probeFix);
  try {
    return await html2canvas(node, {
      scale,
      backgroundColor: C.paper,
      logging: false,
      useCORS: true,
      onclone: (_doc, element) => {
        element.style.transform = 'none';
        if (element.parentElement) {
          element.parentElement.style.width = `${SHEET_W}px`;
          element.parentElement.style.height = `${SHEET_H}px`;
        }
      },
    });
  } finally {
    probeFix.remove();
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/** Plain vector PDF, used if the html2canvas capture fails for any reason. */
async function vectorPdf(certificate: CertificateData) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setFillColor(251, 250, 246);
  doc.rect(0, 0, w, h, 'F');
  doc.setDrawColor(22, 21, 15);
  doc.setLineWidth(0.3);
  doc.rect(6, 6, w - 12, h - 12);
  doc.setDrawColor(201, 194, 177);
  doc.rect(7.6, 7.6, w - 15.2, h - 15.2);
  doc.setTextColor(22, 21, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('LearnAI Hub', 20, 22);
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text(`No. ${certificate.certificateId}`, w - 20, 22, { align: 'right' });
  doc.setFontSize(10);
  doc.text('CERTIFICATE OF COMPLETION', w / 2, 58, { align: 'center' });
  doc.setFont('times', 'italic');
  doc.setFontSize(15);
  doc.setTextColor(107, 101, 90);
  doc.text('This certifies that', w / 2, 74, { align: 'center' });
  doc.setFont('times', 'normal');
  doc.setFontSize(40);
  doc.setTextColor(22, 21, 15);
  doc.text(certificate.studentName, w / 2, 94, { align: 'center' });
  doc.setLineWidth(0.3);
  doc.line(w / 2 - 55, 101, w / 2 + 55, 101);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(107, 101, 90);
  doc.text('has successfully completed the course', w / 2, 112, { align: 'center' });
  doc.setFont('times', 'italic');
  doc.setFontSize(24);
  doc.setTextColor(22, 21, 15);
  doc.text(doc.splitTextToSize(certificate.courseName, 200), w / 2, 126, { align: 'center' });
  const meta = metaLine(certificate);
  if (meta) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 101, 90);
    doc.text(meta.toUpperCase(), w / 2, 146, { align: 'center' });
  }
  doc.setFillColor(198, 243, 107);
  doc.circle(w / 2, h - 36, 13, 'F');
  doc.setFont('times', 'normal');
  doc.setFontSize(15);
  doc.setTextColor(22, 21, 15);
  doc.text(certificate.instructorName, 24, h - 34);
  doc.text(formatDate(certificate.completionDate), w - 24, h - 34, { align: 'right' });
  doc.line(24, h - 31, 94, h - 31);
  doc.line(w - 94, h - 31, w - 24, h - 31);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(107, 101, 90);
  doc.text('INSTRUCTOR', 24, h - 25);
  doc.text('DATE OF COMPLETION', w - 24, h - 25, { align: 'right' });
  doc.save(`${certificate.certificateId}.pdf`);
}

type Feedback = { tone: 'success' | 'danger'; text: string } | null;

function CertificateBody({ certificate }: { certificate: CertificateData }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const downloadPdf = useCallback(async () => {
    const node = sheetRef.current;
    if (!node || downloading) return;
    setDownloading(true);
    setFeedback(null);
    try {
      const [canvas, { jsPDF }] = await Promise.all([renderCertificateCanvas(node), import('jspdf')]);
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 297, 210);
      pdf.save(`${certificate.certificateId}.pdf`);
    } catch {
      try {
        await vectorPdf(certificate);
      } catch {
        setFeedback({ tone: 'danger', text: "We couldn't create the PDF. Try printing it instead." });
      }
    } finally {
      setDownloading(false);
    }
  }, [certificate, downloading]);

  const print = useCallback(() => {
    const node = sheetRef.current;
    if (!node) return;
    const win = window.open('', '_blank', 'width=1200,height=900');
    if (!win) {
      setFeedback({ tone: 'danger', text: 'Allow pop-ups to print, or download the PDF instead.' });
      return;
    }
    const clone = node.cloneNode(true) as HTMLElement;
    clone.style.transform = 'none';
    clone.style.position = 'relative';
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('');
    win.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(certificate.certificateId)}</title>${styles}` +
        '<style>@page{size:A4 landscape;margin:0}html,body{margin:0;background:#fbfaf6}' +
        'body{display:flex;justify-content:center;padding:24px}@media print{body{display:block;padding:0}}</style>' +
        `</head><body class="${escapeHtml(document.body.className)}">${clone.outerHTML}</body></html>`,
    );
    win.document.close();
    let printed = false;
    const go = () => {
      if (printed) return;
      printed = true;
      win.focus();
      win.print();
    };
    win.addEventListener('load', () => {
      (win.document.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(go, 100));
    });
    setTimeout(go, 2500);
  }, [certificate.certificateId]);

  const share = useCallback(async () => {
    setFeedback(null);
    const text = `I completed "${certificate.courseName}" on LearnAI Hub (certificate ${certificate.certificateId}).`;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Certificate: ${certificate.courseName}`, text, url });
        return;
      } catch (error) {
        if ((error as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setFeedback({ tone: 'success', text: 'Copied to your clipboard.' });
    } catch {
      setFeedback({ tone: 'danger', text: "We couldn't copy that. Select the certificate number to copy it." });
    }
  }, [certificate]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-line bg-paper-2 p-3 sm:p-6">
        <ScaledSheet certificate={certificate} sheetRef={sheetRef} />
      </div>

      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        {[
          { term: 'Certificate no.', value: certificate.certificateId, mono: true },
          { term: 'Completed', value: formatDate(certificate.completionDate) },
          { term: 'Issued', value: formatDate(certificate.issueDate) },
        ].map((item) => (
          <div key={item.term} className="bg-card px-4 py-3">
            <dt className="eyebrow text-muted">{item.term}</dt>
            <dd className={cn('mt-1.5 select-all text-sm text-ink', item.mono && 'font-mono tracking-tight')}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      {feedback && (
        <Notice tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        <Button variant="ghost" onClick={share} leading={<ShareIcon className="h-4 w-4" strokeWidth={1.8} />}>
          Share
        </Button>
        <Button variant="outline" onClick={print} leading={<PrinterIcon className="h-4 w-4" strokeWidth={1.8} />}>
          Print
        </Button>
        <Button
          variant="accent"
          onClick={downloadPdf}
          loading={downloading}
          leading={<ArrowDownTrayIcon className="h-4 w-4" strokeWidth={1.8} />}
        >
          {downloading ? 'Preparing PDF…' : 'Download PDF'}
        </Button>
      </div>
    </div>
  );
}

/**
 * Certificate viewer. With `onClose` it opens as a modal; without it the
 * certificate renders inline (e.g. on a dashboard page).
 */
export default function CertificateViewer({
  certificate,
  onClose,
  open = true,
}: {
  certificate: CertificateData;
  onClose?: () => void;
  open?: boolean;
}) {
  if (!onClose) return <CertificateBody certificate={certificate} />;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      eyebrow="Certificate of completion"
      title={
        <>
          {certificate.courseName.length > 40 ? 'Your' : certificate.courseName}{' '}
          <em className="italic">certificate</em>
        </>
      }
      description={`Issued to ${certificate.studentName} by LearnAI Hub.`}
    >
      <CertificateBody certificate={certificate} />
    </Modal>
  );
}
