'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRightIcon, EnvelopeIcon } from '@heroicons/react/24/outline';
import { Button, Field, Input, Notice } from '../../components/ui';
import { dashboardPathFor, getSessionUser, setToken } from '../../lib/session';
import { AuthHeading, AuthShell, OrDivider } from './_components/AuthShell';
import { GoogleButton } from './_components/GoogleButton';
import { PasswordInput } from './_components/PasswordInput';
import {
  apiMessage,
  consumeNext,
  readAuthParams,
  readJson,
  rememberNext,
  withNext,
  type AuthParams,
} from './_components/auth-client';

export default function SignInPage() {
  const router = useRouter();
  const [params, setParams] = useState<AuthParams>({ next: null, error: null, message: null });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const parsed = readAuthParams(window.location.search);
    // Google's error redirects come back without ?next=; it was remembered
    // before leaving. Put it back in the URL, which RouteGuard also reads.
    if (parsed.error && !parsed.next) {
      parsed.next = consumeNext();
      if (parsed.next) {
        window.history.replaceState(window.history.state, '', withNext(window.location.pathname, parsed.next));
      }
    }
    setParams(parsed);
    if (parsed.error) setError(parsed.error);
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch('/auth/api/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await readJson(response);
      if (!response.ok || typeof data.token !== 'string') {
        setError(apiMessage(data, 'Sign-in failed. Please try again.'));
        setSubmitting(false);
        return;
      }

      setToken(data.token);
      if (data.needsRoleSelection) {
        rememberNext(params.next);
        router.replace('/auth/select-role');
        return;
      }
      rememberNext(null);
      router.replace(params.next ?? dashboardPathFor(getSessionUser()?.role));
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.');
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      statement={
        <>
          Pick up <em>right</em> where you left off.
        </>
      }
    >
      <AuthHeading
        eyebrow="Sign in"
        title={
          <>
            Welcome <em>back</em>.
          </>
        }
        description="Sign in to continue your courses, quizzes and conversations with your tutor."
      />

      {(params.message || error) && (
        <div className="mt-8 space-y-3">
          {params.message && <Notice tone="success">{params.message}</Notice>}
          {error && (
            <Notice tone="danger" onDismiss={() => setError(null)}>
              {error}
            </Notice>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leading={<EnvelopeIcon strokeWidth={1.6} />}
          />
        </Field>

        <Field label="Password" htmlFor="password">
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            placeholder="Your password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        <Button
          type="submit"
          size="lg"
          className="mt-2 w-full"
          loading={submitting}
          trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <div className="my-6">
        <OrDivider />
      </div>

      <GoogleButton next={params.next} disabled={submitting} onError={setError} />

      <p className="mt-8 text-center text-sm text-muted lg:text-left">
        New to LearnAI Hub?{' '}
        <Link href={withNext('/auth/signup', params.next)} className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
