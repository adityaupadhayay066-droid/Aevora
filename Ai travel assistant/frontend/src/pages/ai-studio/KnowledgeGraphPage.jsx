import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Share2, Search, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioEmptyState,
  StudioLoadingSkeleton,
} from '../../features/ai-studio/components/StudioPrimitives';

const GROUP_COLORS = {
  user: '#C4A77D',
  booking: '#91B39A',
  city: '#315B40',
  station: '#D4DDD6',
  route: '#C4A77D',
};

/**
 * 3D Force-Sphere Graph Scene with proper geometry disposal.
 */
function GraphScene({ nodes, links, selectedNodeId, onSelectNode, reducedMotion }) {
  const groupRef = useRef(null);

  const layout = useMemo(() => {
    const posMap = new Map();
    const total = Math.max(1, nodes.length);
    nodes.forEach((node, idx) => {
      // Fibonacci sphere distribution for clean non-overlapping 3D placement
      const phi = Math.acos(1 - (2 * (idx + 0.5)) / total);
      const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
      const r = node.group === 'user' || node.group === 'booking' ? 0.9 : 2.8;
      posMap.set(node.id, [
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta),
      ]);
    });
    return posMap;
  }, [nodes]);

  const lineGeometry = useMemo(() => {
    const pts = [];
    links.forEach((link) => {
      const s = layout.get(link.source);
      const t = layout.get(link.target);
      if (s && t) {
        pts.push(new THREE.Vector3(...s), new THREE.Vector3(...t));
      }
    });
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [links, layout]);

  useEffect(() => {
    return () => {
      lineGeometry.dispose();
    };
  }, [lineGeometry]);

  useFrame((_, delta) => {
    if (!reducedMotion && groupRef.current && !selectedNodeId) {
      groupRef.current.rotation.y += delta * 0.08;
    }
  });

  return (
    <group ref={groupRef}>
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial color="#315B40" transparent opacity={0.55} />
      </lineSegments>

      {nodes.map((node) => {
        const pos = layout.get(node.id) || [0, 0, 0];
        const color = GROUP_COLORS[node.group] || '#91B39A';
        const isSelected = selectedNodeId === node.id;
        return (
          <group key={node.id} position={pos}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onSelectNode(node);
              }}
            >
              <sphereGeometry args={[isSelected ? 0.16 : 0.11, 16, 16]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={isSelected ? 0.9 : 0.35}
              />
            </mesh>
            {isSelected && (
              <Html distanceFactor={9} position={[0, 0.24, 0]} center>
                <div className="px-2 py-1 rounded-lg bg-[#0B100D]/95 border border-[#C4A77D]/50 text-[10.5px] font-mono text-[#F1F3ED] whitespace-nowrap">
                  {node.label} ({node.group})
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

/**
 * Knowledge Graph Studio (/ai-studio/knowledge-graph)
 * Backed by GET /api/graph/data (protected).
 */
export default function KnowledgeGraphPage() {
  const { isAuthenticated } = useAuth();
  const reducedMotion = usePrefersReducedMotion();

  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [selectedNode, setSelectedNode] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadGraph = async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const data = await aiStudioApi.getGraphData();
      const nodes = Array.isArray(data?.nodes) ? data.nodes : [];
      const links = Array.isArray(data?.links) ? data.links : [];
      setGraphData({ nodes, links });
      setSelectedNode(nodes[0] || null);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message || 'Failed to fetch graph data from GET /api/graph/data.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <StudioSectionHeader
          badge="Entity Network"
          title="Knowledge Graph Studio"
          subtitle="Interactive 3D graph of stations, cities, trains, and user sessions via GET /api/graph/data."
        />
        <CapabilityGate
          mode="auth"
          endpoint="GET /api/graph/data"
          description="Sign in with your Aveora account to explore the protected Knowledge Graph."
        />
      </div>
    );
  }

  const filteredNodes = graphData.nodes.filter((n) => {
    const matchesGroup = groupFilter === 'all' || n.group === groupFilter;
    const matchesSearch =
      !searchTerm.trim() ||
      n.label?.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      n.id?.toLowerCase().includes(searchTerm.trim().toLowerCase());
    return matchesGroup && matchesSearch;
  });

  const visibleIds = new Set(filteredNodes.map((n) => n.id));
  const filteredLinks = graphData.links.filter(
    (l) => visibleIds.has(l.source) && visibleIds.has(l.target)
  );

  const selectedConnections = selectedNode
    ? graphData.links.filter(
        (l) => l.source === selectedNode.id || l.target === selectedNode.id
      )
    : [];

  return (
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Entity Network"
        title="Knowledge Graph Studio"
        subtitle="Inspect station-city hierarchies, active bookings, and train entities returned by GET /api/graph/data."
        actions={
          <button
            type="button"
            onClick={loadGraph}
            className="px-3 py-1.5 rounded-xl bg-[#17221A] border border-white/10 text-xs text-[#D4DDD6] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Graph</span>
          </button>
        }
      />

      <StudioErrorBanner message={errorMsg} onRetry={loadGraph} />

      {/* Client-side Entity Filter */}
      <div className="p-4 rounded-2xl bg-[#111A14] border border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#C4A77D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter entities by name or ID..."
            className="glass-input w-full h-10 pl-9 pr-3 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['all', 'city', 'station', 'route', 'booking', 'user'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono border capitalize cursor-pointer ${
                groupFilter === g
                  ? 'bg-[#315B40] border-[#C4A77D]/50 text-[#F1F3ED]'
                  : 'bg-[#17221A] border-white/10 text-[#A6B1A7]'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <StudioLoadingSkeleton rows={3} />
      ) : filteredNodes.length === 0 ? (
        <StudioEmptyState
          title="No graph entities match your filter"
          description="Clear your search text or switch entity group filters."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* 3D Graph Canvas */}
          <div className="lg:col-span-8 h-[380px] lg:h-[460px] rounded-2xl overflow-hidden border border-[#C4A77D]/25 bg-[#0B100D]">
            <Canvas camera={{ position: [0, 1.5, 6.2], fov: 45 }}>
              <color attach="background" args={['#0B100D']} />
              <ambientLight intensity={0.8} />
              <directionalLight position={[6, 6, 6]} intensity={1.2} />
              <Suspense fallback={null}>
                <GraphScene
                  nodes={filteredNodes}
                  links={filteredLinks}
                  selectedNodeId={selectedNode?.id}
                  onSelectNode={setSelectedNode}
                  reducedMotion={reducedMotion}
                />
                <OrbitControls enableDamping dampingFactor={0.07} />
              </Suspense>
            </Canvas>
          </div>

          {/* Entity Inspector */}
          <div className="lg:col-span-4 p-5 rounded-2xl bg-[#17221A] border border-white/10 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#C4A77D]">
              <Share2 className="w-4 h-4" />
              <span>Entity Inspector</span>
            </div>

            {selectedNode ? (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#111A14] border border-white/10">
                  <span className="text-[10px] font-mono uppercase text-[#91B39A]">
                    {selectedNode.group}
                  </span>
                  <h3 className="font-display text-base font-bold text-[#F1F3ED] mt-0.5">
                    {selectedNode.label}
                  </h3>
                  <p className="text-[10.5px] font-mono text-[#A6B1A7] mt-1">
                    ID: {selectedNode.id}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10.5px] font-mono uppercase text-[#A6B1A7]">
                    Relationships ({selectedConnections.length})
                  </span>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {selectedConnections.map((link, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 rounded-lg bg-[#111A14] border border-white/8 text-[11px] font-mono text-[#D4DDD6]"
                      >
                        {link.source} —[{link.label}]→ {link.target}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#A6B1A7]">
                Click any node in the 3D graph or select from the list below to inspect connections.
              </p>
            )}

            <div className="pt-2 border-t border-white/10">
              <span className="block text-[10px] font-mono uppercase text-[#A6B1A7] mb-1.5">
                Quick Node Jump ({filteredNodes.length})
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {filteredNodes.slice(0, 14).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNode(n)}
                    className={`px-2 py-1 rounded text-[10.5px] font-mono border cursor-pointer ${
                      selectedNode?.id === n.id
                        ? 'bg-[#315B40] border-[#C4A77D]/50 text-white'
                        : 'bg-[#111A14] border-white/10 text-[#A6B1A7]'
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
