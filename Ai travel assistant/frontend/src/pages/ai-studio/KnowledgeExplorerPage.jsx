import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Search, FileText, Upload, Trash2, RefreshCw, Bookmark } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioErrorBanner,
  StudioEmptyState,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * 06 / Archive RAG Explorer (/ai-studio/knowledge)
 * Query via POST /api/rag/query; Admin indexing via /api/rag/{stats,documents,upload,delete,rebuild}.
 */
export default function KnowledgeExplorerPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

  const { user } = useAuth();
  const isAdmin = Boolean(user && (user.role === 'admin' || user.admin_role === 'super_admin'));

  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState(null);
  const [queryHistory, setQueryHistory] = useState([]);
  const [isQuerying, setIsQuerying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [stats, setStats] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [adminMessage, setAdminMessage] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const fileInputRef = useRef(null);
  const didRunInitialRef = useRef(false);

  const { saveResult } = useStudioStorage();

  const runRagQuery = async (qText) => {
    const clean = String(qText || '').trim();
    if (!clean) return;
    setIsQuerying(true);
    setErrorMsg('');

    try {
      const data = await aiStudioApi.queryRag(clean);
      setResult({ query: clean, ...data });
      setQueryHistory((prev) => [
        { query: clean, at: new Date().toISOString(), chunksCount: data?.chunks?.length || 0 },
        ...prev.slice(0, 9),
      ]);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'RAG query failed. Ensure Express and FastAPI (/rag/query) services are running.'
      );
    } finally {
      setIsQuerying(false);
    }
  };

  useEffect(() => {
    if (initialQuery && !didRunInitialRef.current) {
      didRunInitialRef.current = true;
      runRagQuery(initialQuery);
    }
  }, [initialQuery]);

  const loadAdminKnowledge = async () => {
    if (!isAdmin) return;
    try {
      const [sRes, dRes] = await Promise.all([
        aiStudioApi.getRagStats(),
        aiStudioApi.getRagDocuments(),
      ]);
      setStats(sRes);
      setDocuments(Array.isArray(dRes) ? dRes : []);
    } catch {
      // Ignore if admin endpoints fail
    }
  };

  useEffect(() => {
    loadAdminKnowledge();
  }, [isAdmin]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', 'Travel Guide');
    setAdminMessage('Uploading and indexing document...');
    try {
      const res = await aiStudioApi.uploadRagDocument(formData);
      setAdminMessage(res?.message || 'Document indexed.');
      loadAdminKnowledge();
    } catch (err) {
      setAdminMessage(err?.response?.data?.message || 'Upload failed.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (id) => {
    setConfirmDeleteId(null);
    try {
      const res = await aiStudioApi.deleteRagDocument(id);
      setAdminMessage(res?.message || 'Document deleted.');
      loadAdminKnowledge();
    } catch (err) {
      setAdminMessage(err?.response?.data?.message || 'Delete failed.');
    }
  };

  return (
    <div ref={pageRef} className="space-y-7">
      <StudioSectionHeader
        indexLabel="06 / Archive RAG"
        title={
          <>
            Knowledge <span className="italic text-[#C4A77D]">Archive</span>
          </>
        }
        subtitle="Semantic retrieval against indexed travel dossiers via POST /api/rag/query with verified chunk similarity scores."
      />

      <EstimateDisclaimer text="Excerpts and similarity scores reflect actual chunks returned by the vector index. When no chunks match, an explicit empty-citation notice is rendered." />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runRagQuery(query);
        }}
        data-atelier-row
        className="flex flex-col sm:flex-row items-stretch border-b border-[#C4A77D]/30 focus-within:border-[#C4A77D] bg-[#111A14]/65"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search indexed knowledge base (e.g. places to visit in Kolkata, rail guidelines)..."
          aria-label="Query RAG knowledge base"
          className="flex-1 bg-transparent px-4 py-4 text-sm text-[#F1F3ED] placeholder-[#8E9B90] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isQuerying || !query.trim()}
          className="atelier-btn-ivory px-6 py-3 sm:my-1.5 sm:mr-1.5 disabled:opacity-45 inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{isQuerying ? 'Searching' : 'Retrieve'}</span>
        </button>
      </form>

      <StudioErrorBanner message={errorMsg} />

      {isQuerying && <StudioLoadingSkeleton rows={2} />}

      {result && !isQuerying && (
        <div className="space-y-6">
          <div className="p-6 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="atelier-kicker text-[#C4A77D]">Synthesized Excerpt</span>
              <div className="flex items-center gap-4 text-[10.5px] font-mono tabular-nums text-[#91B39A]">
                <span>Vector DB: {result.vector_db_status || 'Unknown'}</span>
                {result.confidence != null && <span>Confidence: {result.confidence}%</span>}
                <button
                  type="button"
                  onClick={() =>
                    saveResult({
                      module: 'Archive RAG',
                      title: result.query,
                      content: result.response,
                    })
                  }
                  className="text-[#C4A77D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Bookmark className="w-3 h-3" /> Archive
                </button>
              </div>
            </div>
            <p className="text-sm text-[#F1F3ED] whitespace-pre-wrap leading-relaxed">
              {result.response}
            </p>
          </div>

          {Array.isArray(result.chunks) && result.chunks.length > 0 ? (
            <div className="space-y-3">
              <span className="atelier-kicker block">
                Retrieved Source Chunks ({result.chunks.length})
              </span>
              {result.chunks.map((chunk) => (
                <div
                  key={chunk.chunk_id}
                  className="p-4 rounded-[2px] bg-[#111A14]/70 border atelier-hairline space-y-2"
                >
                  <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums">
                    <span className="text-[#C4A77D] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      Chunk #{chunk.chunk_id}
                    </span>
                    <span className="text-[#91B39A]">
                      Similarity: {(Number(chunk.score || 0) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-xs text-[#D4DDD6] leading-relaxed">{chunk.content}</p>
                </div>
              ))}
            </div>
          ) : (
            <StudioEmptyState
              title="No supporting document chunks found in vector DB"
              description="No uploaded document excerpts matched above the similarity threshold for this inquiry."
            />
          )}
        </div>
      )}

      {queryHistory.length > 0 && (
        <div className="pt-4 border-t atelier-hairline space-y-2.5">
          <span className="atelier-kicker block">Session Inquiries</span>
          <div className="flex flex-wrap gap-4">
            {queryHistory.map((h, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setQuery(h.query);
                  runRagQuery(h.query);
                }}
                className="atelier-underline text-xs text-[#8E9B90] hover:text-[#F1F3ED] py-0.5 cursor-pointer"
              >
                {h.query} ({h.chunksCount})
              </button>
            ))}
          </div>
        </div>
      )}

      {isAdmin && (
        <section className="p-6 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/25 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-atelier text-xl font-normal text-[#F1F3ED] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#C4A77D]" />
                Admin Archive Index Manager
              </h3>
              {stats && (
                <p className="text-[11px] font-mono tabular-nums text-[#91B39A] mt-1">
                  {stats.documents_indexed} docs • {stats.chunks_indexed} chunks • {stats.kb_size_kb} KB • DB: {stats.vector_db_status}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.json,.csv,.pdf,.md"
                onChange={handleUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="atelier-btn-ivory px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setAdminMessage('Rebuilding vector index...');
                  try {
                    const res = await aiStudioApi.rebuildRagIndex();
                    setAdminMessage(res?.message || 'Index rebuilt.');
                    loadAdminKnowledge();
                  } catch {
                    setAdminMessage('Rebuild failed.');
                  }
                }}
                className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Rebuild</span>
              </button>
            </div>
          </div>

          {adminMessage && <p className="text-xs font-mono text-[#C4A77D]">{adminMessage}</p>}

          {documents.length > 0 && (
            <div className="divide-y divide-[#C4A77D]/12 border-t atelier-hairline">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="py-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-[#F1F3ED] font-medium truncate">{doc.filename}</p>
                    <p className="text-[10.5px] font-mono text-[#8E9B90]">
                      {doc.category} • {doc.status}
                    </p>
                  </div>

                  {confirmDeleteId === doc.id ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        className="px-2.5 py-1 border border-[#9E5A5A] text-[#E4B8B8] text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 border atelier-hairline text-[#8E9B90] text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(doc.id)}
                      aria-label={`Delete ${doc.filename}`}
                      className="p-1.5 text-[#8E9B90] hover:text-[#C98B8B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
