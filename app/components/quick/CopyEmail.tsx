'use client';
import { useState } from 'react';

export default function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mail">
      <a className="mail-addr" href={`mailto:${email}`}>
        {email}
      </a>
      <button
        type="button"
        className="btn btn-ghost mail-copy"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(email);
            setCopied(true);
            setTimeout(() => setCopied(false), 2200);
          } catch {
            window.location.href = `mailto:${email}`;
          }
        }}
      >
        <span aria-live="polite">{copied ? 'Copied' : 'Copy address'}</span>
      </button>
    </div>
  );
}
