import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileText,
  LifeBuoy,
  Megaphone,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  Workflow,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminApi } from '../../services/api/adminApi';
import { AdminSectionHeader } from '../../components/admin/AdminPrimitives';
import {
  CapabilityNotice,
  DashboardLoadingState,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 05 / AI, RAG & ML Operations (/admin/ai-ops)
 */
export function AdminAiOpsPage() {
  const [metrics, setMetrics] = useState(null);
  const [ragStats, setRagStats] = useState(null);
  const [docs, setDocs] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [n8n, setN8n] = useState(null);
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [faqCategory, setFaqCategory] = useState('general');
  const [editingFaq, setEditingFaq] = useState(null);
  const [confirmOp, setConfirmOp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAiOps = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, rStats, rDocs, kRes, nRes] = await Promise.allSettled([
        adminApi.getAiModelMetrics(),
        adminApi.getRagStats(),
        adminApi.getRagDocuments(),
        adminApi.getChatbotKnowledge(),
        adminApi.getN8nStatus(),
      ]);
      if (mRes.status === 'fulfilled') setMetrics(mRes.value);
      if (rStats.status === 'fulfilled') setRagStats(rStats.value);
      if (rDocs.status === 'fulfilled') setDocs(rDocs.value?.documents || rDocs.value || []);
      if (kRes.status === 'fulfilled') {
        const kList = Array.isArray(kRes.value)
          ? kRes.value
          : kRes.value?.knowledge || kRes.value?.faqs || kRes.value?.data || [];
        setKnowledge(kList);
      }
      if (nRes.status === 'fulfilled') setN8n(nRes.value);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load AI Ops telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAiOps();
  }, [loadAiOps]);

  const handleRetrain = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await adminApi.retrainMlModels();
      setMsg(res?.message || 'ML retrain queued.');
      loadAiOps();
    } catch (err) {
      setError(err?.response?.data?.message || 'Retrain request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRebuildRag = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await adminApi.rebuildRagIndex();
      setMsg(res?.message || 'RAG vector index rebuilt.');
      loadAiOps();
    } catch (err) {
      setError(err?.response?.data?.message || 'RAG rebuild failed.');
    } finally {
      setBusy(false);
    }
  };

  // Deduplicate latest metric run per model_name from MySQL `model_metrics`
  const latestModels = useMemo(() => {
    const rawList = Array.isArray(metrics?.database_metrics) ? metrics.database_metrics : [];
    const seen = new Map();
    for (const row of rawList) {
      if (row?.model_name && !seen.has(row.model_name)) {
        seen.set(row.model_name, row);
      }
    }
    return Array.from(seen.values());
  }, [metrics]);

  const chartData = useMemo(
    () =>
      latestModels.map((m) => ({
        name: String(m.model_name || '').replace(/_/g, ' '),
        samples: Number(m.training_samples || m.metrics_data?.train_samples || 0),
        loss: m.loss !== null && m.loss !== undefined ? Number(Number(m.loss).toFixed(4)) : 0,
        accuracy:
          m.accuracy !== null && m.accuracy !== undefined
            ? Number(Number(m.accuracy).toFixed(1))
            : null,
      })),
    [latestModels]
  );

  const ragSummary = {
    documents: ragStats?.totalDocuments ?? ragStats?.documentsCount ?? docs.length ?? 0,
    chunks: ragStats?.totalChunks ?? ragStats?.chunksCount ?? 0,
    embeddings: ragStats?.totalEmbeddings ?? ragStats?.embeddingsCount ?? 0,
    status: ragStats?.status || (ragStats ? 'Active' : 'Unavailable'),
  };

  const n8nTelemetry = n8n?.telemetry || n8n || {};

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="05"
        category="Intelligence"
        title="AI Studio, RAG & Model Operations"
        subtitle="Real-time FastAPI PyTorch model telemetry, vector RAG knowledge corpus, and n8n automation status."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading || busy}
              onClick={loadAiOps}
              className="atelier-btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmOp({
                  title: 'Trigger PyTorch Model Retraining?',
                  message:
                    'This queues a full ML retraining job on the FastAPI engine using current MySQL data.',
                  onConfirm: handleRetrain,
                })
              }
              className="atelier-btn-brass px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
            >
              Trigger ML Retrain
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmOp({
                  title: 'Rebuild RAG Vector Index?',
                  message:
                    'Re-indexing all RAG documents will recompute embeddings in the vector store.',
                  onConfirm: handleRebuildRag,
                })
              }
              className="atelier-btn-ghost px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
            >
              Rebuild RAG Index
            </button>
          </div>
        }
      />

      {error && (
        <CapabilityNotice
          mode="error"
          title="AI Ops Unavailable"
          description={error}
          onRetry={loadAiOps}
        />
      )}
      {msg && (
        <div className="p-3.5 rounded bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <div className="space-y-6">
          {/* 1. Structured Overview KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A] space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#A4A6AA]">
                Registered Models
              </span>
              <p className="font-atelier text-3xl text-[#F5F2EC]">{latestModels.length}</p>
              <span className="text-[11px] text-[#4E8B63] font-mono">MySQL model_metrics</span>
            </div>
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A] space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#A4A6AA]">
                Total Predictions
              </span>
              <p className="font-atelier text-3xl text-[#C9AD7C]">
                {Number(metrics?.total_predictions ?? 0).toLocaleString('en-IN')}
              </p>
              <span className="text-[11px] text-[#A4A6AA] font-mono">Logged inference runs</span>
            </div>
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A] space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#A4A6AA]">
                RAG Vector Corpus
              </span>
              <p className="font-atelier text-3xl text-[#F5F2EC]">{ragSummary.documents}</p>
              <span className="text-[11px] text-[#A4A6AA] font-mono">
                {ragSummary.chunks} chunks &bull; {ragSummary.status}
              </span>
            </div>
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A] space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#A4A6AA]">
                n8n Automation
              </span>
              <p className="font-atelier text-2xl text-[#F5F2EC] pt-1">
                {n8n?.success ? 'Connected' : n8n ? 'Configured' : 'Offline'}
              </p>
              <span className="text-[11px] text-[#A4A6AA] font-mono">
                {n8nTelemetry?.mode || n8nTelemetry?.status || 'Webhook bridge'}
              </span>
            </div>
          </div>

          {/* 2. AI Model Cards (Structured, Zero Raw JSON) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C9AD7C] flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5" />
                <span>PyTorch &amp; Forecasting Models</span>
              </h3>
              <span className="text-[11px] font-mono text-[#A4A6AA]">
                Latest training runs per model
              </span>
            </div>

            {latestModels.length === 0 ? (
              <CapabilityNotice
                mode="empty"
                title="No Model Metrics Found"
                description="No training runs are recorded in MySQL model_metrics yet. Trigger ML Retrain above when FastAPI is running."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {latestModels.map((m) => {
                  const md = m.metrics_data || {};
                  const accNum =
                    m.accuracy !== null && m.accuracy !== undefined ? Number(m.accuracy) : null;
                  const lossVal =
                    m.loss !== null && m.loss !== undefined ? Number(m.loss).toFixed(4) : '—';
                  const trainedAt = m.last_trained_at
                    ? new Date(m.last_trained_at).toLocaleString()
                    : 'Not recorded';

                  return (
                    <article
                      key={m.id || m.model_name}
                      className="p-5 rounded bg-[#141A22] border border-[#30343A] hover:border-[#C9AD7C]/40 transition-colors space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A4A6AA] block">
                            {md.model_type ? String(md.model_type).replace(/_/g, ' ') : 'ML Model'}
                          </span>
                          <h4 className="font-atelier text-2xl text-[#F5F2EC] capitalize truncate">
                            {String(m.model_name || 'Model').replace(/_/g, ' ')}
                          </h4>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="px-2 py-0.5 rounded bg-[#0F1D18] border border-[#4E8B63]/45 text-[10px] font-mono uppercase text-[#91B39A]">
                            {m.status || 'Active'}
                          </span>
                          <span className="text-[10px] font-mono text-[#A4A6AA]">
                            v{m.model_version || md.model_version || '1.0.0'}
                          </span>
                        </div>
                      </div>

                      {/* Accuracy bar when classification accuracy exists */}
                      {accNum !== null && !Number.isNaN(accNum) && (
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] font-mono">
                            <span className="text-[#A4A6AA]">Evaluation Accuracy</span>
                            <span className="text-[#C9AD7C]">{accNum.toFixed(1)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#080B10] overflow-hidden">
                            <div
                              className="h-full bg-[#C9AD7C]"
                              style={{ width: `${Math.min(100, Math.max(0, accNum))}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#30343A] text-xs">
                        <div>
                          <span className="block text-[10px] font-mono uppercase text-[#A4A6AA]">
                            Loss
                          </span>
                          <span className="font-mono text-[#F5F2EC]">{lossVal}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-mono uppercase text-[#A4A6AA]">
                            Training Samples
                          </span>
                          <span className="font-mono text-[#F5F2EC]">
                            {Number(m.training_samples ?? md.train_samples ?? 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {md.macro_f1 !== undefined && (
                          <div>
                            <span className="block text-[10px] font-mono uppercase text-[#A4A6AA]">
                              Macro F1
                            </span>
                            <span className="font-mono text-[#F5F2EC]">{Number(md.macro_f1).toFixed(3)}</span>
                          </div>
                        )}
                        {md.rating_mae_stars !== undefined && (
                          <div>
                            <span className="block text-[10px] font-mono uppercase text-[#A4A6AA]">
                              Rating MAE
                            </span>
                            <span className="font-mono text-[#F5F2EC]">{md.rating_mae_stars} ★</span>
                          </div>
                        )}
                        {md.demand_mae_passengers !== undefined && (
                          <div>
                            <span className="block text-[10px] font-mono uppercase text-[#A4A6AA]">
                              Demand MAE
                            </span>
                            <span className="font-mono text-[#F5F2EC]">
                              {Number(md.demand_mae_passengers).toLocaleString('en-IN')} pax
                            </span>
                          </div>
                        )}
                        <div>
                          <span className="block text-[10px] font-mono uppercase text-[#A4A6AA]">
                            Last Trained
                          </span>
                          <span className="font-mono text-[11px] text-[#A4A6AA]">{trainedAt}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Training Samples & Loss Visualization */}
          {chartData.length > 0 && (
            <section className="p-5 rounded bg-[#141A22] border border-[#30343A] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C9AD7C] flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Training Volume &amp; Evaluation Loss</span>
                </h3>
                <span className="text-[11px] font-mono text-[#A4A6AA]">
                  Samples vs Loss per model
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#30343A" />
                    <XAxis dataKey="name" stroke="#A4A6AA" fontSize={11} />
                    <YAxis yAxisId="left" stroke="#C9AD7C" fontSize={11} />
                    <YAxis yAxisId="right" orientation="right" stroke="#4E8B63" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0A0E14',
                        borderColor: '#30343A',
                        color: '#F5F2EC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar yAxisId="left" dataKey="samples" name="Training Samples" fill="#C9AD7C" radius={[2, 2, 0, 0]} />
                    <Bar yAxisId="right" dataKey="loss" name="Eval Loss" fill="#4E8B63" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* 4. RAG Knowledge Corpus & n8n Automation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
            <div className="lg:col-span-7 p-5 rounded bg-[#141A22] border border-[#30343A] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono uppercase text-[10.5px] tracking-[0.18em] text-[#C9AD7C] flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>RAG Knowledge Corpus ({docs.length} documents)</span>
                </h3>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono text-[#A4A6AA]">
                    {ragSummary.embeddings} embeddings
                  </span>
                  <label className="atelier-btn-brass px-3 py-1 text-[10.5px] cursor-pointer">
                    Upload Doc
                    <input
                      type="file"
                      accept=".pdf,.txt,.md,.csv,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setBusy(true);
                        setError('');
                        try {
                          const fd = new FormData();
                          fd.append('file', file);
                          const res = await adminApi.uploadRagDocument(fd);
                          setMsg(res?.message || `Uploaded "${file.name}" to RAG corpus.`);
                          loadAiOps();
                        } catch (err) {
                          setError(err?.response?.data?.message || 'RAG document upload failed.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {docs.length === 0 ? (
                <p className="text-xs text-[#A4A6AA] py-4">
                  No knowledge documents indexed in MySQL yet.
                </p>
              ) : (
                <div className="divide-y divide-[#30343A] max-h-60 overflow-y-auto aveora-scroll">
                  {docs.map((d, i) => (
                    <div key={d.id || i} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-[#C9AD7C] shrink-0" />
                        <span className="text-[#F5F2EC] truncate">
                          {d.filename || d.title || d.source || `Document #${i + 1}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded bg-[#10151D] border border-[#30343A] font-mono text-[10px] uppercase text-[#91B39A]">
                          {d.status || 'indexed'}
                        </span>
                        {d.id && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmOp({
                                title: 'Delete RAG Document?',
                                message: `Remove "${d.filename || d.title || d.id}" from the RAG corpus?`,
                                onConfirm: async () => {
                                  await adminApi.deleteRagDocument(d.id);
                                  setMsg('RAG document removed.');
                                  loadAiOps();
                                },
                              })
                            }
                            className="text-rose-300 hover:text-rose-200 p-1 cursor-pointer"
                            title="Delete document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 p-5 rounded bg-[#141A22] border border-[#30343A] flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <h3 className="font-mono uppercase text-[10.5px] tracking-[0.18em] text-[#C9AD7C] flex items-center gap-1.5">
                  <Workflow className="w-3.5 h-3.5" />
                  <span>n8n Automation Engine</span>
                </h3>
                <div className="space-y-2 pt-1">
                  <div className="flex justify-between py-1.5 border-b border-[#30343A]">
                    <span className="text-[#A4A6AA]">Service</span>
                    <span className="text-[#F5F2EC]">{n8n?.service || 'AEVORA n8n Bridge'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#30343A]">
                    <span className="text-[#A4A6AA]">Webhook Status</span>
                    <span className="text-[#91B39A] font-mono">
                      {n8nTelemetry?.configured ? 'Configured' : n8n?.success ? 'Active' : 'Standby'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-[#A4A6AA]">Dispatched Events</span>
                    <span className="text-[#F5F2EC] font-mono">
                      {n8nTelemetry?.totalSent ?? n8nTelemetry?.dispatched ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError('');
                  try {
                    const res = await adminApi.testN8nWebhook('all');
                    setMsg(res?.message || 'Webhook test dispatched.');
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Webhook test failed.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="atelier-btn-ghost w-full py-2.5 cursor-pointer disabled:opacity-50"
              >
                Test n8n Integration
              </button>
            </div>
          </div>

          {/* 5. Chatbot Knowledge FAQ CRUD */}
          <section className="p-5 rounded bg-[#141A22] border border-[#30343A] space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-mono uppercase text-[10.5px] tracking-[0.18em] text-[#C9AD7C]">
                Chatbot FAQ Knowledge Base ({knowledge.length})
              </h3>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!faqQuestion.trim() || !faqAnswer.trim()) return;
                setError('');
                try {
                  if (editingFaq) {
                    await adminApi.updateChatbotKnowledge(editingFaq.id, {
                      question: faqQuestion.trim(),
                      answer: faqAnswer.trim(),
                      category: faqCategory.trim() || 'general',
                    });
                    setMsg('FAQ entry updated.');
                    setEditingFaq(null);
                  } else {
                    await adminApi.addChatbotKnowledge({
                      question: faqQuestion.trim(),
                      answer: faqAnswer.trim(),
                      category: faqCategory.trim() || 'general',
                    });
                    setMsg('FAQ entry added.');
                  }
                  setFaqQuestion('');
                  setFaqAnswer('');
                  loadAiOps();
                } catch (err) {
                  setError(err?.response?.data?.message || 'Failed to save FAQ knowledge.');
                }
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-2"
            >
              <input
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                placeholder="Question / Trigger phrase..."
                className="atelier-input md:col-span-4 h-9 px-3"
              />
              <input
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                placeholder="Verified concierge answer..."
                className="atelier-input md:col-span-5 h-9 px-3"
              />
              <input
                value={faqCategory}
                onChange={(e) => setFaqCategory(e.target.value)}
                placeholder="Category"
                className="atelier-input md:col-span-1 h-9 px-2"
              />
              <button type="submit" className="atelier-btn-brass md:col-span-2 h-9 cursor-pointer">
                {editingFaq ? 'Update FAQ' : 'Add FAQ'}
              </button>
            </form>

            {knowledge.length === 0 ? (
              <p className="text-[#A4A6AA]">No custom chatbot FAQ entries configured yet.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto aveora-scroll">
                {knowledge.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded bg-[#0A0E14] border border-[#30343A] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#F5F2EC]">
                        {item.question}{' '}
                        <span className="font-mono text-[10px] text-[#C9AD7C] ml-1">
                          [{item.category || 'general'}]
                        </span>
                      </p>
                      <p className="text-[#A4A6AA] mt-1 break-words">{item.answer}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFaq(item);
                          setFaqQuestion(item.question || '');
                          setFaqAnswer(item.answer || '');
                          setFaqCategory(item.category || 'general');
                        }}
                        className="text-[10.5px] font-mono text-[#C9AD7C] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmOp({
                            title: 'Delete FAQ Entry?',
                            message: `Remove "${item.question}" from chatbot knowledge?`,
                            onConfirm: async () => {
                              await adminApi.deleteChatbotKnowledge(item.id);
                              setMsg('FAQ entry deleted.');
                              loadAiOps();
                            },
                          })
                        }
                        className="text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {confirmOp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded border border-[#C9AD7C]/40 bg-[#141A22] p-5 space-y-4">
            <h3 className="font-mono uppercase text-xs text-[#C9AD7C]">{confirmOp.title}</h3>
            <p className="text-xs text-[#D1D5DB]">{confirmOp.message}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOp(null)}
                className="atelier-btn-ghost px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmOp.onConfirm;
                  setConfirmOp(null);
                  await fn();
                }}
                className="atelier-btn-brass px-3 py-1.5 text-xs cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 06 / Emergency SOS Command Center (/admin/sos)
 */
export function AdminSosPage() {
  const [sosAlerts, setSosAlerts] = useState([]);
  const [secAlerts, setSecAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('unresolved');
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [confirmResolve, setConfirmResolve] = useState(null);
  const [resolving, setResolving] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sosRes, secRes] = await Promise.allSettled([
        adminApi.getSosAlerts(),
        adminApi.getSecurityAlerts(),
      ]);
      if (sosRes.status === 'fulfilled') {
        setSosAlerts(Array.isArray(sosRes.value) ? sosRes.value : sosRes.value?.alerts || []);
      }
      if (secRes.status === 'fulfilled') {
        setSecAlerts(secRes.value?.alerts || []);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load SOS dispatch queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
    const timer = window.setInterval(() => {
      loadAlerts();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [loadAlerts]);

  const alertTypes = useMemo(() => {
    const set = new Set(secAlerts.map((a) => a.alert_type).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [secAlerts]);

  const filteredSecAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return secAlerts.filter((a) => {
      if (statusFilter === 'unresolved' && a.resolved) return false;
      if (statusFilter === 'resolved' && !a.resolved) return false;
      if (typeFilter !== 'all' && a.alert_type !== typeFilter) return false;
      if (!q) return true;
      return (
        String(a.alert_type || '').toLowerCase().includes(q) ||
        String(a.ip_address || '').toLowerCase().includes(q) ||
        String(a.location || '').toLowerCase().includes(q) ||
        String(a.User?.email || '').toLowerCase().includes(q)
      );
    });
  }, [secAlerts, statusFilter, typeFilter, searchQuery]);

  const activeSosCount = sosAlerts.filter((s) => (s.status || 'active') !== 'resolved').length;
  const unresolvedSecCount = secAlerts.filter((a) => !a.resolved).length;
  const resolvedSecCount = secAlerts.filter((a) => a.resolved).length;

  const formatTimestamp = (ts) => {
    if (!ts) return 'Timestamp unavailable';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return 'Timestamp unavailable';
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="06"
        category="Emergency Response"
        title="Emergency SOS Command Center"
        subtitle="Monitor live traveler distress dispatches, GPS coordinates, and triage security alerts."
        actions={
          <button
            type="button"
            onClick={loadAlerts}
            className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Queue</span>
          </button>
        }
      />

      {error && <CapabilityNotice mode="error" title="Dispatch Error" description={error} />}
      {notice && (
        <div className="p-3.5 rounded bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="space-y-6 text-xs">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded bg-[#141A22] border border-[#C81E32]/40 space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#E4B8B8]">
                Active SOS Dispatches
              </span>
              <p className="font-atelier text-3xl text-[#F5F2EC]">{activeSosCount}</p>
              <span className="text-[11px] font-mono text-[#A4A6AA]">
                {sosAlerts.length} total signals logged
              </span>
            </div>
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A] space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C9AD7C]">
                Open Security Alerts
              </span>
              <p className="font-atelier text-3xl text-[#C9AD7C]">{unresolvedSecCount}</p>
              <span className="text-[11px] font-mono text-[#A4A6AA]">
                Requires triage or resolution
              </span>
            </div>
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A] space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#A4A6AA]">
                Resolved Incidents
              </span>
              <p className="font-atelier text-3xl text-[#91B39A]">{resolvedSecCount}</p>
              <span className="text-[11px] font-mono text-[#A4A6AA]">
                Audited &amp; closed
              </span>
            </div>
          </div>

          {/* Balanced Two-Column Command Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Live SOS Signals */}
            <section className="lg:col-span-5 p-5 rounded bg-[#141A22] border border-[#30343A] space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#30343A] pb-3">
                <h3 className="font-mono uppercase text-[10.5px] tracking-[0.18em] text-[#E4B8B8] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Live SOS Signals ({sosAlerts.length})</span>
                </h3>
                <span className="text-[10px] font-mono text-[#A4A6AA]">
                  {activeSosCount} active
                </span>
              </div>

              {sosAlerts.length === 0 ? (
                <div className="p-6 rounded border border-dashed border-[#30343A] bg-[#0A0E14] text-center text-[#A4A6AA]">
                  No SOS distress signals logged.
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1 aveora-scroll">
                  {sosAlerts.map((s) => {
                    const emType = s.emergency_type || s.details?.emergency_type || 'SOS Dispatch';
                    const issueText = s.note || s.issue || s.details?.note || s.details?.issue || '';
                    const passengerName =
                      s.passenger_name ||
                      s.user_name ||
                      s.User?.name ||
                      s.details?.passenger_name ||
                      s.User?.email ||
                      s.email ||
                      (s.user_id ? `User #${s.user_id}` : 'Guest Passenger');
                    const passengerEmail = s.passenger_email || s.email || s.User?.email || '';
                    const trainNumber = s.train_number || s.details?.train_number || '';
                    const trainName = s.train_name || s.details?.train_name || '';
                    const trainDisplay = [trainNumber, trainName].filter(Boolean).join(' • ');
                    const berthSeat = s.berth_seat_number || s.details?.berth_seat_number || '';
                    const locName =
                      s.location_name ||
                      s.details?.location_name ||
                      s.location ||
                      'Awaiting GPS / location metadata';
                    const lat = s.latitude ?? s.details?.latitude;
                    const lng = s.longitude ?? s.details?.longitude;
                    const isResolved = (s.status || 'active') === 'resolved';
                    return (
                      <article
                        key={s.id}
                        className={`p-4 rounded border space-y-2.5 ${
                          isResolved
                            ? 'bg-[#0E1319] border-[#30343A]'
                            : 'bg-[#190D10] border-[#C81E32]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F5F2EC]">
                            {emType}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                              isResolved
                                ? 'bg-[#0F1D18] text-[#91B39A] border border-[#4E8B63]/40'
                                : 'bg-[#C81E32]/20 text-[#FCA5A5] border border-[#C81E32]/50'
                            }`}
                          >
                            {s.status || 'active'}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[#F5F2EC] font-semibold text-xs">
                            {passengerName}
                            {passengerEmail && passengerEmail !== passengerName && (
                              <span className="font-mono text-[10px] font-normal text-[#A4A6AA] ml-1.5">
                                ({passengerEmail})
                              </span>
                            )}
                          </p>
                          {issueText && issueText !== emType && (
                            <p className="text-[11.5px] text-[#FCA5A5] bg-[#220A0E]/80 border border-[#C81E32]/30 rounded px-2.5 py-1.5">
                              <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#E4B8B8] mr-1.5">
                                Issue:
                              </span>
                              {issueText}
                            </p>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[10.5px]">
                            <div className="px-2 py-1 rounded bg-[#0A0E14]/80 border border-white/10">
                              <span className="text-[#A4A6AA]">Train: </span>
                              <span className="text-[#F5F2EC]">{trainDisplay || 'Not specified'}</span>
                            </div>
                            <div className="px-2 py-1 rounded bg-[#0A0E14]/80 border border-white/10">
                              <span className="text-[#A4A6AA]">Berth/Seat: </span>
                              <span className="text-[#F5F2EC]">{berthSeat || 'Not specified'}</span>
                            </div>
                          </div>
                          <p className="text-[#D1D5DB] text-[11px]">{locName}</p>
                          <p className="font-mono text-[10.5px] text-[#A4A6AA]">
                            {formatTimestamp(s.created_at || s.timestamp)}
                          </p>
                          {lat != null && lng != null && (
                            <p className="font-mono text-[10.5px] text-[#C9AD7C]">
                              GPS: {Number(lat).toFixed(4)}, {Number(lng).toFixed(4)}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedAlert({ kind: 'sos', data: s })}
                              className="font-mono text-[10.5px] text-[#C9AD7C] hover:underline cursor-pointer"
                            >
                              Inspect Details
                            </button>
                            {lat != null && lng != null && (
                              <a
                                href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono text-[10.5px] text-[#91B39A] hover:underline"
                              >
                                Map ↗
                              </a>
                            )}
                          </div>
                          {s.security_alert_id && !isResolved && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmResolve({
                                  id: s.security_alert_id,
                                  label: `${emType} (${locName})`,
                                })
                              }
                              className="px-2.5 py-1 rounded border border-[#4E8B63]/50 bg-[#0F1D18] font-mono text-[10px] uppercase text-[#91B39A] hover:bg-[#152921] cursor-pointer"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Security Alerts Queue */}
            <section className="lg:col-span-7 p-5 rounded bg-[#141A22] border border-[#30343A] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#30343A] pb-3">
                <h3 className="font-mono uppercase text-[10.5px] tracking-[0.18em] text-[#C9AD7C]">
                  Security Alerts Queue ({filteredSecAlerts.length} of {secAlerts.length})
                </h3>
                <div className="flex items-center gap-1.5">
                  {['unresolved', 'all', 'resolved'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusFilter(tab)}
                      className={`px-2.5 py-1 rounded font-mono text-[10px] uppercase tracking-[0.12em] cursor-pointer transition ${
                        statusFilter === tab
                          ? 'bg-[#C9AD7C]/15 text-[#C9AD7C] border border-[#C9AD7C]/50'
                          : 'bg-[#0A0E14] text-[#A4A6AA] border border-[#30343A] hover:text-[#F5F2EC]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter & Search Row */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by IP, alert type, location, or user..."
                  className="atelier-input flex-1 h-9 px-3 text-xs"
                />
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="atelier-input h-9 px-3 font-mono text-[11px]"
                >
                  {alertTypes.map((t) => (
                    <option key={t} value={t}>
                      {t === 'all' ? 'All Alert Types' : t}
                    </option>
                  ))}
                </select>
              </div>

              {filteredSecAlerts.length === 0 ? (
                <div className="p-8 rounded border border-dashed border-[#30343A] bg-[#0A0E14] text-center text-[#A4A6AA]">
                  No security alerts match the current filter.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1 aveora-scroll">
                  {filteredSecAlerts.map((a) => (
                    <div
                      key={a.id}
                      className="p-3.5 rounded bg-[#0E1319] border border-[#30343A] hover:border-[#C9AD7C]/35 flex flex-wrap items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[#F5F2EC] font-medium truncate">
                            {a.alert_type}
                          </span>
                          <span className="font-mono text-[10px] text-[#A4A6AA]">
                            #{a.id}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[#A4A6AA]">
                          {a.ip_address || '—'} &bull; {a.location || 'Portal'} &bull;{' '}
                          {formatTimestamp(a.created_at)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedAlert({ kind: 'security', data: a })}
                          className="atelier-btn-ghost px-2.5 py-1.5 text-[10.5px] cursor-pointer"
                        >
                          Details
                        </button>
                        {!a.resolved ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmResolve({
                                id: a.id,
                                label: `${a.alert_type} (${a.ip_address || 'Unknown IP'})`,
                              })
                            }
                            className="atelier-btn-brass px-3 py-1.5 text-[10.5px] cursor-pointer"
                          >
                            Resolve
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 rounded bg-[#0F1D18] border border-[#4E8B63]/40 font-mono text-[10px] uppercase text-[#91B39A]">
                            Resolved
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Alert Detail Drawer / Modal */}
      {selectedAlert && (
        <div
          onClick={() => setSelectedAlert(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded border border-[#C9AD7C]/40 bg-[#141A22] p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#30343A] pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C9AD7C]">
                  {selectedAlert.kind === 'sos' ? 'SOS Dispatch Dossier' : 'Security Alert Dossier'}
                </p>
                <h3 className="font-atelier text-xl text-[#F5F2EC] mt-0.5">
                  {selectedAlert.data.alert_type ||
                    selectedAlert.data.emergency_type ||
                    `Incident #${selectedAlert.data.id}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="atelier-btn-ghost px-2.5 py-1 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono text-[11px]">
              <div className="p-2.5 rounded bg-[#0A0E14] border border-[#30343A]">
                <span className="block text-[9.5px] uppercase text-[#A4A6AA]">Passenger Name</span>
                <span className="text-[#F5F2EC] truncate block">
                  {selectedAlert.data.passenger_name ||
                    selectedAlert.data.user_name ||
                    selectedAlert.data.User?.name ||
                    selectedAlert.data.details?.passenger_name ||
                    'Anonymous'}
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#0A0E14] border border-[#30343A]">
                <span className="block text-[9.5px] uppercase text-[#A4A6AA]">Email / User</span>
                <span className="text-[#F5F2EC] truncate block">
                  {selectedAlert.data.passenger_email ||
                    selectedAlert.data.email ||
                    selectedAlert.data.User?.email ||
                    (selectedAlert.data.user_id ? `User #${selectedAlert.data.user_id}` : 'Anonymous')}
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#0A0E14] border border-[#30343A]">
                <span className="block text-[9.5px] uppercase text-[#A4A6AA]">Train Name / Number</span>
                <span className="text-[#F5F2EC] truncate block">
                  {[
                    selectedAlert.data.train_number || selectedAlert.data.details?.train_number,
                    selectedAlert.data.train_name || selectedAlert.data.details?.train_name,
                  ]
                    .filter(Boolean)
                    .join(' • ') || 'Not specified'}
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#0A0E14] border border-[#30343A]">
                <span className="block text-[9.5px] uppercase text-[#A4A6AA]">Berth / Seat Number</span>
                <span className="text-[#F5F2EC] truncate block">
                  {selectedAlert.data.berth_seat_number ||
                    selectedAlert.data.details?.berth_seat_number ||
                    'Not specified'}
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#0A0E14] border border-[#30343A] col-span-2">
                <span className="block text-[9.5px] uppercase text-[#A4A6AA]">Issue / Problem</span>
                <span className="text-[#FCA5A5] block">
                  {selectedAlert.data.note ||
                    selectedAlert.data.issue ||
                    selectedAlert.data.details?.note ||
                    selectedAlert.data.details?.issue ||
                    selectedAlert.data.emergency_type ||
                    '—'}
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#0A0E14] border border-[#30343A]">
                <span className="block text-[9.5px] uppercase text-[#A4A6AA]">Location</span>
                <span className="text-[#F5F2EC]">
                  {selectedAlert.data.location_name || selectedAlert.data.location || 'Unavailable'}
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#0A0E14] border border-[#30343A]">
                <span className="block text-[9.5px] uppercase text-[#A4A6AA]">Timestamp</span>
                <span className="text-[#F5F2EC]">
                  {formatTimestamp(selectedAlert.data.created_at || selectedAlert.data.timestamp)}
                </span>
              </div>
            </div>

            {selectedAlert.data.details && typeof selectedAlert.data.details === 'object' && (
              <div className="p-3 rounded bg-[#0A0E14] border border-[#30343A] space-y-1.5">
                <p className="font-mono text-[10px] uppercase text-[#C9AD7C]">Telemetry Details</p>
                {Object.entries(selectedAlert.data.details).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-white/5 py-1 last:border-0">
                    <span className="font-mono text-[#A4A6AA]">{k}</span>
                    <span className="text-[#F5F2EC] text-right break-all">
                      {typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmResolve && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded border border-[#C9AD7C]/40 bg-[#141A22] p-5 space-y-4">
            <h3 className="font-mono uppercase text-xs text-[#C9AD7C]">
              Confirm Alert Resolution
            </h3>
            <p className="text-xs text-[#D1D5DB]">
              Mark <span className="text-[#F5F2EC] font-medium">{confirmResolve.label}</span> as
              resolved?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={resolving}
                onClick={() => setConfirmResolve(null)}
                className="atelier-btn-ghost px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resolving}
                onClick={async () => {
                  setResolving(true);
                  setError('');
                  try {
                    await adminApi.resolveSecurityAlert(confirmResolve.id);
                    setNotice(`Alert "${confirmResolve.label}" marked as resolved.`);
                    setConfirmResolve(null);
                    loadAlerts();
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Unable to resolve alert.');
                  } finally {
                    setResolving(false);
                  }
                }}
                className="atelier-btn-brass px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
              >
                {resolving ? 'Resolving...' : 'Confirm Resolve'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 07 / Security, Audit Logs, Sessions & Anti-Scraping (/admin/security)
 */
export function AdminSecurityPage() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [antiScrape, setAntiScrape] = useState(null);
  const [secSettings, setSecSettings] = useState(null);
  const [unblockIp, setUnblockIp] = useState('');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadSecurity = useCallback(async (q = search) => {
    setLoading(true);
    setError('');
    try {
      const [aRes, sRes, asRes, setRes] = await Promise.allSettled([
        adminApi.getAuditLogs({ page: 1, limit: 25, search: q }),
        adminApi.getSessions(),
        adminApi.getAntiScrapingStats(),
        adminApi.getAdminSecuritySettings(),
      ]);
      if (aRes.status === 'fulfilled') setAuditLogs(aRes.value?.logs || []);
      if (sRes.status === 'fulfilled') setSessions(sRes.value?.sessions || []);
      if (asRes.status === 'fulfilled') setAntiScrape(asRes.value);
      if (setRes.status === 'fulfilled') setSecSettings(setRes.value?.settings || null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load security module.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadSecurity();
  }, []);

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="07"
        category="Security & Compliance"
        title="Audit Trail, Sessions & Defense"
        subtitle="Inspect immutable administrator actions, terminate live tokens, manage anti-scraping blocks, and tune global password policy."
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}
      {msg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {msg}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadSecurity(search);
              }}
              className="flex gap-2"
            >
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search admin audit action or IP..." className="atelier-input flex-1 h-9 px-3" />
              <button type="submit" className="atelier-btn-brass px-4 h-9 cursor-pointer">Filter</button>
            </form>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {auditLogs.map((l) => (
                <div key={l.id} className="p-3.5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/14 flex justify-between gap-2">
                  <div>
                    <p className="font-mono text-[#C4A77D]">{l.action}</p>
                    <p className="text-[#8A968C]">Target: {l.target_id || 'System'} &bull; {l.ip_address}</p>
                  </div>
                  <span className="font-mono text-[10px] text-[#8A968C]">
                    {l.created_at ? new Date(l.created_at).toLocaleString() : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            {secSettings && (
              <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
                <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Global Password Policy
                </h3>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Enforce Strong Passwords</span>
                  <input
                    type="checkbox"
                    checked={Boolean(secSettings.enforce_strong_password)}
                    onChange={async (e) => {
                      setError('');
                      try {
                        const res = await adminApi.updateAdminSecuritySettings({
                          enforce_strong_password: e.target.checked,
                        });
                        setSecSettings(res.settings);
                        setMsg('Password policy saved.');
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Failed to update security settings.');
                      }
                    }}
                    className="accent-[#C4A77D]"
                  />
                </label>
                <p className="font-mono text-[#8A968C]">Min Length: {secSettings.min_password_length} chars</p>
              </div>
            )}

            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">Anti-Scraping Shield</h3>
              <p className="font-mono text-[#8A968C]">Blocked IPs: {(antiScrape?.blacklistedIps || antiScrape?.blockedIps || []).length}</p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!unblockIp.trim()) return;
                  setError('');
                  try {
                    const res = await adminApi.unblockScrapingIp(unblockIp.trim());
                    setMsg(res?.message || 'IP unblock executed.');
                    setUnblockIp('');
                    loadSecurity();
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Failed to unblock IP.');
                  }
                }}
                className="flex gap-2"
              >
                <input value={unblockIp} onChange={(e) => setUnblockIp(e.target.value)} placeholder="IP to unblock..." className="atelier-input flex-1 min-w-0 h-9 px-3 font-mono" />
                <button type="submit" className="atelier-btn-brass px-3 h-9 cursor-pointer shrink-0">Unblock</button>
              </form>
            </div>

            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-2 max-h-64 overflow-y-auto aveora-scroll">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">Active Sessions ({sessions.length})</h3>
              {sessions.map((s) => (
                <div key={s.session_id} className="p-2.5 rounded bg-[#080B09] flex justify-between items-center gap-2">
                  <span className="truncate min-w-0">{s.User?.email || `User #${s.user_id}`} ({s.ip_address})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminApi.revokeSession(s.session_id);
                        loadSecurity();
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Failed to revoke session.');
                      }
                    }}
                    className="text-[#E4B8B8] cursor-pointer shrink-0"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 08 / Concierge Support Queue & System Announcements (/admin/support)
 */
export function AdminSupportPage() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [replyMsg, setReplyMsg] = useState('');
  const [announcements, setAnnouncements] = useState([]);
  const [reports, setReports] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tRes, aRes, rRes, nRes] = await Promise.allSettled([
        adminApi.getTickets(),
        adminApi.getAnnouncements(),
        adminApi.getReports(),
        adminApi.getNotifications(),
      ]);
      if (tRes.status === 'fulfilled') setTickets(tRes.value?.tickets || []);
      if (aRes.status === 'fulfilled') setAnnouncements(aRes.value?.announcements || []);
      if (rRes.status === 'fulfilled') {
        const repList = Array.isArray(rRes.value)
          ? rRes.value
          : rRes.value?.reports || rRes.value?.data || [];
        setReports(repList);
      }
      if (nRes.status === 'fulfilled') {
        const notifs = Array.isArray(nRes.value)
          ? nRes.value
          : nRes.value?.notifications || nRes.value?.data || [];
        setNotifications(notifs);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load support desk.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const inspectTicket = async (id) => {
    try {
      const res = await adminApi.getTicketDetails(id);
      setSelected(res?.ticket || null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load ticket thread.');
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selected?.id || !replyMsg.trim()) return;
    try {
      await adminApi.replyToTicket(selected.id, { message: replyMsg.trim(), status: 'In Progress' });
      setReplyMsg('');
      inspectTicket(selected.id);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Reply failed.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="08"
        category="Concierge Desk"
        title="Support Queue & System Bulletins"
        subtitle="Respond to traveler support inquiries, adjust ticket statuses, and broadcast official notifications."
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-5 space-y-2.5">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <LifeBuoy className="w-3.5 h-3.5" />
              Tickets ({tickets.length})
            </h3>
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => inspectTicket(t.id)}
                className={`w-full text-left p-4 rounded-[2px] border cursor-pointer ${
                  selected?.id === t.id ? 'bg-[#142219] border-[#C4A77D]' : 'bg-[#0F1612] border-[#C4A77D]/16'
                }`}
              >
                <div className="flex justify-between font-mono text-[10px] text-[#C4A77D]">
                  <span>#{t.id} &bull; {t.User?.email || 'Traveler'}</span>
                  <span>{t.status}</span>
                </div>
                <p className="text-white font-medium mt-1">{t.subject}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-4">
              {!selected ? (
                <p className="text-[#8A968C]">Select a ticket to reply or update status.</p>
              ) : (
                <>
                  <div className="flex justify-between items-center border-b border-white/10 pb-3">
                    <div>
                      <h4 className="font-atelier text-xl text-white">{selected.subject}</h4>
                      <span className="font-mono text-[10px] text-[#8A968C]">{selected.category}</span>
                    </div>
                    <select
                      value={selected.status}
                      onChange={async (e) => {
                        setError('');
                        try {
                          await adminApi.updateTicketStatus(selected.id, { status: e.target.value });
                          inspectTicket(selected.id);
                          loadAll();
                        } catch (err) {
                          setError(err?.response?.data?.message || 'Unable to update ticket status.');
                        }
                      }}
                      className="atelier-input h-8 px-2 font-mono text-[11px]"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>

                  {Array.isArray(selected.SupportAttachments) && selected.SupportAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selected.SupportAttachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={async () => {
                            try {
                              const blob = await adminApi.downloadTicketAttachment(att.id);
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = att.file_name || `att-${att.id}`;
                              a.click();
                              URL.revokeObjectURL(url);
                            } catch (err) {
                              setError(err?.response?.data?.message || 'Unable to download attachment.');
                            }
                          }}
                          className="atelier-btn-ghost px-3 py-1 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>{att.file_name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {(selected.SupportMessages || []).map((m) => (
                      <div key={m.id} className="p-3 rounded bg-[#080B09] border border-white/10">
                        <span className="font-mono text-[10px] text-[#C4A77D]">{m.sender_type}</span>
                        <p className="text-[#F1F3ED] mt-0.5">{m.message}</p>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleReply} className="flex gap-2">
                    <input value={replyMsg} onChange={(e) => setReplyMsg(e.target.value)} placeholder="Send administrator response..." className="atelier-input flex-1 min-w-0 h-10 px-3" />
                    <button type="submit" className="atelier-btn-brass px-4 h-10 inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                      <Send className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>
                  </form>
                </>
              )}
            </div>

            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5" />
                System Announcements ({announcements.length})
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  try {
                    await adminApi.createAnnouncement({ title: annTitle, message: annMessage });
                    setAnnTitle('');
                    setAnnMessage('');
                    loadAll();
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Failed to publish announcement.');
                  }
                }}
                className="flex flex-wrap gap-2"
              >
                <input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required placeholder="Title" className="atelier-input w-full sm:w-40 h-9 px-3" />
                <input value={annMessage} onChange={(e) => setAnnMessage(e.target.value)} required placeholder="Announcement text..." className="atelier-input flex-1 min-w-[180px] h-9 px-3" />
                <button type="submit" className="atelier-btn-brass px-4 h-9 cursor-pointer shrink-0">Broadcast</button>
              </form>
              <div className="space-y-2">
                {announcements.map((ann) => (
                  <div key={ann.id} className="p-3 rounded bg-[#080B09] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-white font-medium">{ann.title}</p>
                      <p className="text-[#8A968C] break-words">{ann.message}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.toggleAnnouncement(ann.id);
                            loadAll();
                          } catch (err) {
                            setError(err?.response?.data?.message || 'Failed to toggle announcement.');
                          }
                        }}
                        className="font-mono text-[10px] text-[#C4A77D] cursor-pointer"
                      >
                        {ann.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.deleteAnnouncement(ann.id);
                            loadAll();
                          } catch (err) {
                            setError(err?.response?.data?.message || 'Failed to delete announcement.');
                          }
                        }}
                        className="text-[#E4B8B8] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* User & Data Discrepancy Reports */}
            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
                User & Data Discrepancy Reports ({reports.length})
              </h3>
              {reports.length === 0 ? (
                <p className="text-[#8A968C]">No user or data discrepancy reports logged.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto aveora-scroll">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded bg-[#080B09] border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-white font-medium truncate">
                          {rep.title || rep.type || `Report #${rep.id}`}
                        </p>
                        <p className="text-[#8A968C] line-clamp-2">{rep.description || rep.message || '—'}</p>
                      </div>
                      <select
                        value={rep.status || 'open'}
                        onChange={async (e) => {
                          try {
                            await adminApi.updateReport(rep.id, { status: e.target.value });
                            loadAll();
                          } catch (err) {
                            setError(err?.response?.data?.message || 'Failed to update report.');
                          }
                        }}
                        className="atelier-input h-8 px-2 font-mono text-[10.5px] shrink-0"
                      >
                        <option value="open">Open</option>
                        <option value="investigating">Investigating</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Admin Notification Inbox */}
            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
                  Admin Notification Inbox ({notifications.length})
                </h3>
                {notifications.some((n) => !n.is_read) && (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminApi.markAllNotificationsRead().catch(() => {});
                      loadAll();
                    }}
                    className="font-mono text-[10px] text-[#C4A77D] hover:underline cursor-pointer"
                  >
                    Mark All Read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-[#8A968C]">Notification inbox is empty.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto aveora-scroll">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded bg-[#080B09] border border-white/10 flex items-center justify-between gap-2 ${
                        n.is_read ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-white font-medium truncate">{n.title || 'System Notification'}</p>
                        <p className="text-[#8A968C] line-clamp-2">{n.message}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!n.is_read && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminApi.markNotificationRead(n.id).catch(() => {});
                              loadAll();
                            }}
                            className="font-mono text-[10px] text-[#C4A77D] hover:underline cursor-pointer"
                          >
                            Read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.deleteNotification(n.id).catch(() => {});
                            loadAll();
                          }}
                          className="text-[#E4B8B8] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
