import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Share2, Search, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioEmptyState,
  StudioLoadingSkeleton,
} from '../../features/ai-studio/components/StudioPrimitives';

const GROUP_COLORS = {
  user: '#C7AD85',
  booking: '#B8BEC7',
  trip: '#91B39A',
  city: '#C7AD85',
  station: '#F5F3EF',
  route: '#C7AD85',
};

function GraphScene({ nodes, links, selectedNodeId, onSelectNode, reducedMotion }) {
  const groupRef = useRef(null);

  const layout = useMemo(() => {
    const posMap = new Map();
    const total = Math.max(1, nodes.length);
    nodes.forEach((node, idx) => {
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
        <lineBasicMaterial color="#C7AD85" transparent opacity={0.55} />
      </lineSegments>

      {nodes.map((node) => {
        const pos = layout.get(node.id) || [0, 0, 0];
        const color = GROUP_COLORS[node.group] || '#B8BEC7';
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
                <div className="px-2.5 py-1 rounded-lg bg-[#060A10]/95 border border-[#C7AD85]/50 text-[10.5px] font-mono text-[#F5F3EF] whitespace-nowrap">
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
 * 09 / Knowledge Graph (/ai-studio/knowledge-graph)
 * Backed by GET /api/graph/data (protected).
 */
export default function KnowledgeGraphPage() {
  const { isAuthenticated } = useAuth();
  const reducedMotion = usePrefersReducedMotion();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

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
      <div ref={pageRef} className="space-y-6">
        <StudioSectionHeader
          indexLabel="09 / Knowledge Graph"
          title={
            <>
              Entity <span className="italic text-[#C7AD85]">Constellation</span>
            </>
          }
          subtitle="Interactive 3D network of stations, cities, trains, and patron bookings via GET /api/graph/data."
        />
        <CapabilityGate
          mode="auth"
          endpoint="GET /api/graph/data"
          description="Sign in with your Aveora account to inspect the protected Knowledge Graph."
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
    <div ref={pageRef} className="space-y-7">
      <StudioSectionHeader
        indexLabel="09 / Knowledge Graph"
        title={
          <>
            Entity <span className="italic text-[#C7AD85]">Constellation</span>
          </>
        }
        subtitle="Inspect station-city hierarchies, active bookings, and train entities returned by GET /api/graph/data."
        actions={
          <button
            type="button"
            onClick={loadGraph}
            className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        }
      />

      <StudioErrorBanner message={errorMsg} onRetry={loadGraph} />

      <div
        data-atelier-row
        className="p-4 rounded-lg bg-[#0B111A] border atelier-hairline flex flex-wrap items-center justify-between gap-4"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter entities by name or ID..."
            className="atelier-input w-full h-10 pl-9 pr-3 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          {['all', 'city', 'station', 'route', 'booking', 'trip', 'user'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              data-active={groupFilter === g ? 'true' : 'false'}
              className={`atelier-underline pb-1 text-[10.5px] font-mono uppercase tracking-[0.18em] cursor-pointer ${
                groupFilter === g ? 'text-[#F5F3EF]' : 'text-[#858D99] hover:text-[#F5F3EF]'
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 h-[380px] lg:h-[460px] rounded-lg overflow-hidden border border-[#C7AD85]/25 bg-[#060A10]">
            <Canvas camera={{ position: [0, 1.5, 6.2], fov: 45 }}>
              <color attach="background" args={['#060A10']} />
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

          <div className="lg:col-span-4 p-5 rounded-lg bg-[#0B111A] border atelier-hairline space-y-4">
            <div className="flex items-center gap-2 atelier-kicker text-[#C7AD85] pb-2 border-b atelier-hairline">
              <Share2 className="w-3.5 h-3.5" />
              <span>Entity Dossier</span>
            </div>

            {selectedNode ? (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-lg bg-[#060A10] border atelier-hairline">
                  <span className="atelier-kicker text-[#B8BEC7]">{selectedNode.group}</span>
                  <h3 className="font-atelier text-2xl font-light text-[#F5F3EF] mt-1">
                    {selectedNode.label}
                  </h3>
                  <p className="text-[10.5px] font-mono text-[#858D99] mt-1">
                    ID: {selectedNode.id}
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="atelier-kicker block">
                    Connections ({selectedConnections.length})
                  </span>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {selectedConnections.map((link, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 rounded-lg bg-[#060A10] border atelier-hairline text-[10.5px] font-mono text-[#D4DDD6]"
                      >
                        {link.source} —[{link.label}]→ {link.target}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#858D99]">
                Select any node in the 3D constellation to inspect its relationships.
              </p>
            )}

            <div className="pt-3 border-t atelier-hairline">
              <span className="atelier-kicker block mb-2">
                Nodes ({filteredNodes.length})
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {filteredNodes.slice(0, 14).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNode(n)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-mono border cursor-pointer ${
                      selectedNode?.id === n.id
                        ? 'bg-[#0F1724] border-[#C7AD85] text-[#F5F3EF]'
                        : 'bg-[#060A10] border-[#C7AD85]/16 text-[#858D99]'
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
