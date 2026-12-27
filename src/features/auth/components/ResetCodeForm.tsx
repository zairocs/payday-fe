import { useId, useRef, useState } from 'react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { FieldShell } from '@/components/shared/Field';

const LENGTH = 6;

/** Takes the emailed code, then opens the new password page with a one-time token in its address. */
export function ResetCodeForm({ email }: { email: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);

  function startAgain(message?: string) {
    setCode('');
    setError(message);
    input.current?.focus();
  }

  async function verify(value: string) {
    if (busy) return;
    if (value.length < LENGTH) return startAgain('Enter the 6 digits from the email.');
    setBusy('verify');
    try {
      const { token } = await apiClient.verifyResetCode(email, value);
      navigate(`/reset-password?token=${encodeURIComponent(token)}`, { replace: true });
    } catch (err) {
      startAgain(err instanceof Error ? err.message : 'The code wasn’t checked. Try again.');
      setBusy(null);
    }
  }

  async function resend() {
    setBusy('resend');
    try {
      toast.success((await apiClient.forgotPassword(email)).message);
      startAgain();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The code wasn’t sent. Try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void verify(code);
      }}
      className="space-y-5"
    >
      <FieldShell
        id={id}
        label="6-digit code"
        error={error}
        hint="It works for 10 minutes. Check your spam folder if you don’t see it."
      >
        <InputOTP
          ref={input}
          id={id}
          autoFocus
          maxLength={LENGTH}
          placeholder={'–'.repeat(LENGTH)}
          pattern={REGEXP_ONLY_DIGITS}
          // Lets a code copied as "123 456" be pasted.
          pasteTransformer={(text) => text.replace(/\D/g, '')}
          value={code}
          onChange={(value) => {
            setCode(value);
            if (value) setError(undefined);
          }}
          onComplete={verify}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-message`}
        >
          <InputOTPGroup>
            {Array.from({ length: LENGTH }, (_, index) => (
              <InputOTPSlot key={index} index={index} invalid={Boolean(error)} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </FieldShell>
      <Button
        type="submit"
        fullWidth
        loading={busy === 'verify'}
        loadingText="Checking code…"
        disabled={busy !== null}
      >
        Continue
      </Button>
      <Button
        variant="ghost"
        fullWidth
        loading={busy === 'resend'}
        loadingText="Sending code…"
        disabled={busy !== null}
        onClick={resend}
      >
        Send a new code
      </Button>
    </form>
  );
}
