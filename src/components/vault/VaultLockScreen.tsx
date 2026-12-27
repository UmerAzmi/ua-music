import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, Unlock } from 'lucide-react';
import type { ThemeMode } from '../../types/music';
import { BrandMark } from '../ui/BrandMark';
import { BracketWaveform } from '../ui/BracketWaveform';
import { Switch } from '../ui/Switch';
import { ThemeToggle } from '../ui/ThemeToggle';

interface VaultLockScreenProps {
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode, coords: { x: number; y: number }) => void;
  onUnlock: (passphrase: string, remember: boolean) => Promise<void>;
  externalError?: string;
}

export function VaultLockScreen({
  theme,
  onToggleTheme,
  onUnlock,
  externalError,
}: VaultLockScreenProps) {
  const [passphrase, setPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(t);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!passphrase) {
      setError('Please enter your access passphrase.');
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onUnlock(passphrase, remember);
      setPassphrase('');
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('Web Crypto')
          ? err.message
          : 'Incorrect passphrase. Please check and try again.';
      setError(msg);
      inputRef.current?.focus();
      inputRef.current?.select();
    } finally {
      setSubmitting(false);
    }
  }

  const displayError = error || externalError || '';

  return (
    <section
      aria-label="Unlock UA Music Vault"
      className="relative z-20 flex h-full w-full items-center justify-center overflow-hidden p-5"
    >
      {/* Giant faint architectural watermark */}
      <div
        aria-hidden="true"
        className="font-display pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[clamp(6rem,22vw,18rem)] leading-none font-extrabold tracking-[-0.04em] text-[var(--watermark)] select-none"
      >
        VAULT
      </div>

      <div className="fixed top-5 right-5 z-30">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="glass-chrome relative w-full max-w-[432px] overflow-hidden rounded-3xl p-7 sm:p-8"
      >
        {/* Subtle animated crimson border beam */}
        <div
          aria-hidden="true"
          className="border-beam-ring pointer-events-none absolute inset-0 rounded-[inherit] p-[1px] opacity-70"
        />

        <div className="relative z-10">
          <div className="mb-6 flex items-center justify-between gap-3.5 border-b border-[var(--border)] pb-5">
            <div className="flex items-center gap-3.5">
              <BrandMark className="h-11 w-11 rounded-2xl" />
              <div>
                <div className="font-display text-lg font-extrabold tracking-[0.1em] text-[var(--text)] uppercase">
                  UA<span className="text-[var(--accent)]">.</span>MUSIC
                </div>
                <div className="font-mono-code mt-0.5 inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-bright)] uppercase">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>AES-256 Encrypted</span>
                </div>
              </div>
            </div>
            <BracketWaveform playing={false} className="h-8 w-11" />
          </div>

          <h1 className="font-display mb-2 pb-0.5 text-2xl font-extrabold text-[var(--text)]">
            Unlock your music
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-[var(--text-muted)]">
            Enter your private access passphrase to decrypt your catalog. Keep this device
            unlocked so you never have to re-enter it.
          </p>

          <form onSubmit={handleSubmit} noValidate>
            <label
              htmlFor="vault-pass-input"
              className="font-mono-code mb-2 block text-[10px] font-bold tracking-[0.14em] text-[var(--text-subtle)] uppercase"
            >
              Access passphrase
            </label>

            <div className="relative flex items-center">
              <input
                ref={inputRef}
                id="vault-pass-input"
                type={showPass ? 'text' : 'password'}
                value={passphrase}
                onChange={(e) => {
                  setPassphrase(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter passphrase..."
                autoComplete="current-password"
                className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)]/75 pr-12 pl-4 text-base text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide passphrase' : 'Show passphrase'}
                aria-pressed={showPass}
                className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {showPass ? (
                  <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                ) : (
                  <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="mt-4">
              <Switch
                checked={remember}
                onCheckedChange={setRemember}
                label="Keep this device unlocked"
              />
            </div>

            <div
              role="alert"
              aria-live="polite"
              className="mt-3 min-h-[20px] text-xs font-medium text-[var(--danger)]"
            >
              {displayError}
            </div>

            <motion.button
              type="submit"
              disabled={submitting}
              whileHover={{ scale: submitting ? 1 : 1.01 }}
              whileTap={{ scale: submitting ? 1 : 0.985 }}
              className="font-mono-code mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] text-xs font-bold tracking-[0.14em] text-[var(--accent-fg)] uppercase shadow-[0_8px_26px_var(--accent-glow)] transition-[filter,opacity] hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Decrypting library...' : 'Unlock Library'}</span>
            </motion.button>
          </form>
        </div>
      </motion.div>
    </section>
  );
}
