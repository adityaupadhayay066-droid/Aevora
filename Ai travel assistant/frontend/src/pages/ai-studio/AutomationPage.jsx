import React, { useState, useEffect, useRef } from 'react';
import { Workflow, Play, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * 10 / Automation Studio (/ai-studio/automation)
 * Strictly Admin-Only: GET /api/n8n/status and POST /api/n8n/test (`adminProtect`).
 */
export default function AutomationPage() {
  const { user } = useAuth();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.admin_role === 'super_admin')
  );

  const [telemetry, setTelemetry] = useState(null);
  const [testType, setTestType] = useState('all');
  const [testResults, setTestResults] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadStatus = async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await aiStudioApi.getN8nStatus();
      setTelemetry(res?.telemetry || null);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to load n8n automation status.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, [isAdmin]);

  const handleRunTest = async () => {
    setConfirmOpen(false);
    setIsTesting(true);
    setErrorMsg('');
    try {
      const res = await aiStudioApi.testN8nWebhook(testType);
      setTestResults(res?.results || null);
      loadStatus();
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Failed to dispatch n8n test webhook.');
    } finally {
      setIsTesting(false);
    }
  };

  if (!isAdmin) {
    return (
      <div ref={pageRef} className="space-y-6">
        <StudioSectionHeader
          indexLabel="10 / Automation Studio"
          title={
            <>
              Workflow <span className="italic text-[#C4A77D]">Diagnostics</span>
            </>
          }
          subtitle="Authorized n8n workflow status and webhook diagnostics (/api/n8n/*)."
        />
        <CapabilityGate
          mode="admin"
          endpoint="GET /api/n8n/status • POST /api/n8n/test"
          description="n8n diagnostics and webhook triggers are restricted to Administrator sessions (adminProtect). Inbound callbacks require server-side N8N_WEBHOOK_SECRET."
        />
      </div>
    );
  }

  return (
    <div ref={pageRef} className="space-y-7">
      <StudioSectionHeader
        indexLabel="10 / Automation Studio"
        title={
          <>
            Workflow <span className="italic text-[#C4A77D]">Diagnostics</span>
          </>
        }
        subtitle="Inspect n8n workflow telemetry and dispatch confirmation-gated connectivity checks."
        actions={
          <button
            type="button"
            onClick={loadStatus}
            className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        }
      />

      <EstimateDisclaimer text="Security notice: Webhook signing secrets (N8N_WEBHOOK_SECRET) remain strictly server-side and are never transmitted to the browser." />

      <StudioErrorBanner message={errorMsg} onRetry={loadStatus} />

      {isLoading ? (
        <StudioLoadingSkeleton rows={2} />
      ) : telemetry ? (
        <div className="grid grid-cols-1 md:grid-cols-3 border-y atelier-hairline divide-y md:divide-y-0 md:divide-x divide-[#C4A77D]/16">
          <div className="py-5 md:pr-6 space-y-1.5">
            <span className="atelier-kicker block">Engine Status</span>
            <p className="font-atelier text-2xl font-light text-[#F1F3ED]">
              {telemetry.lastStatus || 'Unknown'}
            </p>
          </div>
          <div className="py-5 md:px-6 space-y-1.5">
            <span className="atelier-kicker block">Dispatched Events</span>
            <p className="font-atelier text-2xl font-light text-[#C4A77D] tabular-nums">
              {telemetry.totalDispatched ?? 0}
            </p>
          </div>
          <div className="py-5 md:pl-6 space-y-1.5">
            <span className="atelier-kicker block">Webhook Base</span>
            <p className="text-xs font-mono text-[#91B39A] truncate">
              {telemetry.webhookUrls?.base || 'http://localhost:5678/webhook'}
            </p>
          </div>
        </div>
      ) : null}

      <div
        data-atelier-row
        className="p-6 rounded-[2px] bg-[#111A14] border atelier-hairline space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-atelier text-xl font-normal text-[#F1F3ED] flex items-center gap-2">
              <Workflow className="w-4 h-4 text-[#C4A77D]" />
              Webhook Connectivity Diagnostics
            </h3>
            <p className="text-xs text-[#8E9B90] mt-0.5">
              Dispatch a synthetic test ping (event: test.ping) to configured n8n workflows.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <select
              value={testType}
              onChange={(e) => setTestType(e.target.value)}
              className="atelier-input h-10 px-3 text-xs font-mono"
            >
              <option value="all">All Workflows</option>
              <option value="support">Support Automation</option>
              <option value="booking">Booking Automation</option>
              <option value="delay">Delay Alert Automation</option>
            </select>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={isTesting}
              className="atelier-btn-ivory h-10 px-5 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>{isTesting ? 'Pinging...' : 'Test Webhook'}</span>
            </button>
          </div>
        </div>

        {confirmOpen && (
          <div className="p-4 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/45 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#F1F3ED] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C4A77D]" />
              Confirm sending diagnostic ping to <strong>{testType}</strong> n8n webhook(s)?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="atelier-btn-ghost px-3 py-1.5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunTest}
                className="atelier-btn-ivory px-4 py-1.5 cursor-pointer"
              >
                Confirm Ping
              </button>
            </div>
          </div>
        )}

        {testResults && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            {Object.entries(testResults).map(([key, val]) => (
              <div
                key={key}
                className="p-4 rounded-[2px] bg-[#0B100D] border atelier-hairline space-y-1 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono uppercase text-[#C4A77D]">{key}</span>
                  <span className="font-mono text-[#91B39A]">{val.status}</span>
                </div>
                {val.error && <p className="text-[11px] text-[#C98B8B] truncate">{val.error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
