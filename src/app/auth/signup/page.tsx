'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRightIcon, EnvelopeIcon, UserIcon } from '@heroicons/react/24/outline';
import { Button, Field, Input, Notice } from '../../components/ui';
import { dashboardPathFor, getSessionUser, setToken } from '../../lib/session';
import { AuthHeading, AuthShell, OrDivider } from '../signin/_components/AuthShell';
import { GoogleButton } from '../signin/_components/GoogleButton';
import { PasswordInput } from '../signin/_components/PasswordInput';
import {
  apiMessage,
  readAuthParams,
  readJson,
  rememberNext,
  withNext,
  type AuthParams,
} from '../signin/_components/auth-client';

const MIN_PASSWORD = 8;

export default function SignUpPage() {
  const router = useRouter();
  const [params, setParams] = useState<AuthParams>({ next: null, error: null, message: null });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const parsed = readAuthParams(window.location.search);
    setParams(parsed);
    if (parsed.error) setError(parsed.error);
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) {
      setPasswordError(`Use at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setPasswordError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/auth/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      const data = await readJson(response);
      if (!response.ok || typeof data.token !== 'string') {
        setError(apiMessage(data, 'We couldn’t create your account. Please try again.'));
        setSubmitting(false);
        return;
      }

      setToken(data.token);
      if (data.needsRoleSelection) {
        rememberNext(params.next);
        router.replace('/auth/select-role');
        return;
      }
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
          Learn deeply, with a tutor that’s <em>read</em> the lesson.
        </>
      }
      topRight={<p className="eyebrow text-faint">Step 01 / 02</p>}
    >
      <AuthHeading
        eyebrow="Create your account"
        title={
          <>
            Start learning, <em>properly</em>.
          </>
        }
        description="It takes a minute. Next, you’ll choose whether you’re here to learn or to teach."
      />

      {error && (
        <div className="mt-8">
          <Notice tone="danger" onDismiss={() => setError(null)}>
            {error}
          </Notice>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Field label="Name" htmlFor="name">
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            leading={<UserIcon strokeWidth={1.6} />}
          />
        </Field>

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

        <Field
          label="Password"
          htmlFor="password"
          hint={`At least ${MIN_PASSWORD} characters.`}
          error={passwordError}
        >
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            placeholder="Choose a password"
            required
            minLength={MIN_PASSWORD}
            maxLength={72}
            invalid={Boolean(passwordError)}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (passwordError && e.target.value.length >= MIN_PASSWORD) setPasswordError(null);
            }}
          />
        </Field>

        <Button
          type="submit"
          size="lg"
          className="mt-2 w-full"
          loading={submitting}
          trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
        >
          {submitting ? 'Creating your account…' : 'Create account'}
        </Button>
      </form>

      <div className="my-6">
        <OrDivider />
      </div>

      <GoogleButton next={params.next} label="Sign up with Google" disabled={submitting} onError={setError} />

      <p className="mt-8 text-center text-sm text-muted lg:text-left">
        Already have an account?{' '}
        <Link href={withNext('/auth/signin', params.next)} className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
