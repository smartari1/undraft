import { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { Check, AlertTriangle, Terminal } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useHead } from '../lib/useHead';
import { lookupDeviceCode, approveDeviceCode } from '../lib/api';

function normalizeCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export default function Device() {
  useHead({ title: 'Authorize CLI - Undraft', noindex: true });
  const { user, loading: authLoading } = useAuth();
  const [params] = useSearchParams();

  const [code, setCode] = useState(normalizeCode(params.get('code') || ''));
  const [status, setStatus] = useState<'idle' | 'checking' | 'ok' | 'bad' | 'approving' | 'approved' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const didAutoCheck = useRef(false);

  async function checkCode(raw: string) {
    const normalized = normalizeCode(raw);
    if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) {
      setStatus('bad');
      setErrorMsg('Enter a code like ABCD-2345.');
      return;
    }
    setStatus('checking');
    setErrorMsg(null);
    try {
      const res = await lookupDeviceCode(normalized);
      if (res.expired) {
        setStatus('bad');
        setErrorMsg('This code has expired. Re-run `undraft login`.');
      } else if (res.approved) {
        setStatus('bad');
        setErrorMsg('This code has already been used.');
      } else {
        setStatus('ok');
      }
    } catch (err: any) {
      setStatus('bad');
      setErrorMsg(err.message || 'Code not found.');
    }
  }

  useEffect(() => {
    const initial = params.get('code');
    if (initial && !didAutoCheck.current && !authLoading && user) {
      didAutoCheck.current = true;
      checkCode(initial);
    }
  }, [params, authLoading, user]);

  async function handleApprove() {
    setStatus('approving');
    setErrorMsg(null);
    try {
      await approveDeviceCode(code);
      setStatus('approved');
    } catch (err: any) {
      setStatus('error');
      setErrorMsg(err.message || 'Could not authorize.');
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center">
              <Terminal className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">Authorize CLI</h1>
              <p className="text-xs text-gray-500">Connect a terminal or agent to your Undraft account</p>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {status === 'approved' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-green-700">
                  <Check className="w-5 h-5" />
                  <span className="font-medium">Authorized</span>
                </div>
                <p className="text-sm text-gray-600">
                  You can return to your terminal. The CLI should log in within a couple of seconds.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="code-input" className="block text-sm font-medium text-gray-700 mb-2">
                    Enter the code shown in your terminal
                  </label>
                  <input
                    id="code-input"
                    type="text"
                    value={code}
                    onChange={(e) => {
                      setCode(normalizeCode(e.target.value));
                      setStatus('idle');
                      setErrorMsg(null);
                    }}
                    placeholder="ABCD-2345"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={9}
                    className="w-full px-4 py-3 text-center text-xl font-mono tracking-widest border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>

                {user && (
                  <div className="text-xs text-gray-500">
                    Signed in as <span className="font-medium text-gray-700">{user.email}</span>. A new API key named
                    "CLI (today)" will be created and granted access.
                  </div>
                )}

                {errorMsg && (
                  <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700">{errorMsg}</p>
                  </div>
                )}

                <div className="flex gap-2">
                  {status === 'ok' ? (
                    <button
                      onClick={handleApprove}
                      disabled={status !== 'ok'}
                      className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Authorize
                    </button>
                  ) : (
                    <button
                      onClick={() => checkCode(code)}
                      disabled={status === 'checking' || status === 'approving' || code.length < 9}
                      className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {status === 'checking' ? 'Checking…' : status === 'approving' ? 'Authorizing…' : 'Continue'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-gray-500">
          Didn't expect this? Close this page — no access will be granted unless you click Authorize.
        </p>
      </div>
    </div>
  );
}
