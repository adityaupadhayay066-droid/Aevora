import React, { useState, useEffect } from 'react';
import { Workflow, Play, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Automation Studio (/ai-studio/automation)
 * Strictly Admin-Only: GET /api/n8n/status and POST /api/n8n/test (`adminProtect`).
 * Never exposes or stores webhook secrets in the browser.
 */
export default function AutomationPage() {
  const { user } = useAuth();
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
      setErrorMsg(
        err?.response?.data?.message || 'Unable to load n8n automation status.'
      );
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
      setErrorMsg(
        err?.response?.data?.message || 'Failed to dispatch n8n test webhook.'
      );
    } finally {
      setIsTesting(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <StudioSectionHeader
          badge="Admin Workflow Engine"
          title="Automation Studio"
          subtitle="Authorized n8n workflow status and webhook diagnostics (/api/n8n/*)."
        />
        <CapabilityGate
          mode="admin"
          endpoint="GET /api/n8n/status • POST /api/n8n/test"
          description="n8n diagnostics and webhook triggers are restricted to Administrator sessions (adminProtect). Inbound callback routes require server-side N8N_WEBHOOK_SECRET."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Admin Workflow Engine"
        title="Automation Studio"
        subtitle="Inspect n8n workflow telemetry and run confirmation-gated webhook connectivity diagnostics."
        actions={
          <button
            type="button"
            onClick={loadStatus}
            className="px-3 py-1.5 rounded-xl bg-[#17221A] border border-white/10 text-xs text-[#D4DDD6] inline-flex items-center gap-1.5 cursor-pointer"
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1">
            <span className="text-[10.5px] font-mono uppercase text-[#A6B1A7]">
              Engine Status
            </span>
            <p className="text-lg font-display font-bold text-[#F1F3ED]">
              {telemetry.lastStatus || 'Unknown'}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1">
            <span className="text-[10.5px] font-mono uppercase text-[#A6B1A7]">
              Dispatched Events
            </span>
            <p className="text-lg font-display font-bold text-[#C4A77D]">
              {telemetry.totalDispatched ?? 0}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1">
            <span className="text-[10.5px] font-mono uppercase text-[#A6B1A7]">
              Configured Webhooks
            </span>
            <p className="text-xs font-mono text-[#91B39A] truncate">
              {telemetry.webhookUrls?.base || 'http://localhost:5678/webhook'}
            </p>
          </div>
        </div>
      ) : null}

      {/* Confirmation-Gated Diagnostic Trigger */}
      <div className="p-5 rounded-2xl bg-[#111A14] border border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#F1F3ED] flex items-center gap-2">
              <Workflow className="w-4 h-4 text-[#C4A77D]" />
              Webhook Connectivity Diagnostics
            </h3>
            <p className="text-xs text-[#A6B1A7] mt-0.5">
              Send a synthetic test ping (`event: test.ping`) to configured n8n workflows.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={testType}
              onChange={(e) => setTestType(e.target.value)}
              className="glass-input h-9 px-3 text-xs font-mono"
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
              className="px-4 h-9 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>{isTesting ? 'Pinging...' : 'Test Webhook'}</span>
            </button>
          </div>
        </div>

        {confirmOpen && (
          <div className="p-3.5 rounded-xl bg-[#17221A] border border-[#C4A77D]/45 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#F1F3ED] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#C4A77D]" />
              Confirm sending diagnostic ping to <strong>{testType}</strong> n8n webhook(s)?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-3 py-1 rounded-lg bg-white/5 text-[#A6B1A7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunTest}
                className="px-3 py-1 rounded-lg bg-[#315B40] text-white font-semibold cursor-pointer"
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
                className="p-3.5 rounded-xl bg-[#17221A] border border-white/10 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono uppercase text-[#C4A77D]">{key}</span>
                  <span className="font-mono text-[#91B39A]">{val.status}</span>
                </div>
                {val.error && <p className="text-[11px] text-rose-300 truncate">{val.error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
