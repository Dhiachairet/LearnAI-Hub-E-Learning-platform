'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ButtonLink, PageLoader } from '../../components/ui';
import { authFetch, clearToken, dashboardPathFor, getSessionUser, setToken } from '../../lib/session';
import { AuthHeading, AuthShell } from '../signin/_components/AuthShell';
import { apiMessage, consumeNext, readJson, takeHashToken } from '../signin/_components/auth-client';
import { RoleForm, type RoleFormValues } from './_components/RoleForm';

type Status = 'loading' | 'ready' | 'expired';

function firstName(name?: string) {
  return name?.trim().split(/\s+/)[0] || '';
}

export default function SelectRolePage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('loading');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Google sign-up hands the temporary token over in the URL fragment;
    // email sign-up and sign-in have already stored it.
    const fromHash = takeHashToken();
    if (fromHash) setToken(fromHash);

    const user = getSessionUser();
    if (!user) {
      setStatus('expired');
      return;
    }
    if (user.role && !user.needsRoleSelection) {
      router.replace(consumeNext() ?? dashboardPathFor(user.role));
      return;
    }
    setName(firstName(user.name));
    setStatus('ready');
  }, [router]);

  const handleSubmit = async (values: RoleFormValues) => {
    setError(null);
    if (!getSessionUser()) {
      setStatus('expired');
      return;
    }
    setSubmitting(true);
    try {
      const response = await authFetch('/auth/api/update-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await readJson(response);

      if (response.status === 401) {
        clearToken();
        setStatus('expired');
        setSubmitting(false);
        return;
      }
      // Another tab signed in with a full session meanwhile: nothing to choose.
      const current = getSessionUser();
      if (response.status === 409 && current?.role && !current.needsRoleSelection) {
        router.replace(consumeNext() ?? dashboardPathFor(current.role));
        return;
      }
      if (!response.ok || typeof data.token !== 'string') {
        setError(apiMessage(data, 'We couldn’t save your role. Please try again.'));
        setSubmitting(false);
        return;
      }

      setToken(data.token);
      router.replace(consumeNext() ?? dashboardPathFor(getSessionUser()?.role ?? values.role));
    } catch {
      setError('We couldn’t reach the server. Check your connection and try again.');
      setSubmitting(false);
    }
  };

  const statement = (
    <>
      Learn something. Or <em>teach</em> it.
    </>
  );

  if (status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper">
        <PageLoader label="Loading your account" />
      </div>
    );
  }

  if (status === 'expired') {
    return (
      <AuthShell statement={statement}>
        <AuthHeading
          eyebrow="Choose your role"
          title={
            <>
              Let’s get you <em>signed in</em> first.
            </>
          }
          description="We couldn’t find an active sign-up session, or it has expired. Sign in again and you’ll come straight back here to choose your role."
        />
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <ButtonLink href="/auth/signin" size="lg" className="w-full">
            Sign in
          </ButtonLink>
          <ButtonLink href="/auth/signup" variant="outline" size="lg" className="w-full">
            Create an account
          </ButtonLink>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell statement={statement} width="md" topRight={<p className="eyebrow text-faint">Step 02 / 02</p>}>
      <AuthHeading
        eyebrow="Choose your role"
        title={
          name ? (
            <>
              Nice to meet you, <em>{name}</em>.
            </>
          ) : (
            <>
              How will you use <em>LearnAI</em>?
            </>
          )
        }
        description="This sets up your dashboard. Choose carefully — after this, only an admin can change it."
      />
      <RoleForm submitting={submitting} error={error} onDismissError={() => setError(null)} onSubmit={handleSubmit} />
    </AuthShell>
  );
}
