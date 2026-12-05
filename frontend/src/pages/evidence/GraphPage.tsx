import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Share2, Info } from 'lucide-react';
import { sakshyaApi } from '../../services/sakshyaApi';
import type { CaseGraphResponse, GraphEdgePayload, GraphNodePayload } from '../../types/domain';
import { Card, CardHeader } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/common/States';
import { PageTransition } from '../../components/common/MotionPrimitives';
import { useTheme } from '../../hooks/useTheme';

const NODE_TYPE_STYLES_DARK: Record<string, { bg: string; border: string; label: string }> = {
  evidence_file: { bg: '#0D1936', border: '#3B82F6', label: 'Evidence File' },
  phone: { bg: '#072227', border: '#22D3EE', label: 'Phone' },
  upi_id: { bg: '#1D1838', border: '#8B5CF6', label: 'UPI ID' },
  transaction_id: { bg: '#0A1E33', border: '#38BDF8', label: 'Transaction ID' },
  amount: { bg: '#0D211A', border: '#34D399', label: 'Amount' },
  url: { bg: '#28121B', border: '#F87171', label: 'URL' },
  email: { bg: '#111A30', border: '#60A5FA', label: 'Email' },
  person_name: { bg: '#131A2D', border: '#94A3B8', label: 'Person / Alias' },
  bank_account: { bg: '#251D0D', border: '#FBBF24', label: 'Bank Account' },
  ifsc: { bg: '#111A30', border: '#818CF8', label: 'IFSC' },
};

const NODE_TYPE_STYLES_LIGHT: Record<string, { bg: string; border: string; label: string }> = {
  evidence_file: { bg: '#EFF6FF', border: '#2563EB', label: 'Evidence File' },
  phone: { bg: '#ECFDF5', border: '#047857', label: 'Phone' },
  upi_id: { bg: '#F5F3FF', border: '#7C3AED', label: 'UPI ID' },
  transaction_id: { bg: '#F0F9FF', border: '#0369A1', label: 'Transaction ID' },
  amount: { bg: '#F0FDFA', border: '#0D9488', label: 'Amount' },
  url: { bg: '#FEF2F2', border: '#B91C1C', label: 'URL' },
  email: { bg: '#F1F5F9', border: '#334155', label: 'Email' },
  person_name: { bg: '#F8FAFC', border: '#64748B', label: 'Person / Alias' },
  bank_account: { bg: '#FFFBEB', border: '#B45309', label: 'Bank Account' },
  ifsc: { bg: '#EEF2FF', border: '#4F46E5', label: 'IFSC' },
};

type CustomNodeData = {
  label: string;
  nodeType: string;
  subtitle?: string;
  isDark: boolean;
};

const EntityGraphNode: React.FC<NodeProps<Node<CustomNodeData>>> = ({ data, selected }) => {
  const paletteMap = data.isDark ? NODE_TYPE_STYLES_DARK : NODE_TYPE_STYLES_LIGHT;
  const palette = paletteMap[data.nodeType] || {
    bg: data.isDark ? '#0B1226' : '#FFFFFF',
    border: '#64748B',
    label: data.nodeType,
  };

  return (
    <div
      style={{
        backgroundColor: palette.bg,
        borderColor: selected ? '#22D3EE' : palette.border,
      }}
      className={`min-w-[190px] max-w-[250px] rounded-xl border px-3.5 py-2.5 shadow-card transition-shadow ${
        selected ? 'ring-2 ring-teal/40 shadow-card-hover' : ''
      }`}
    >
      <Handle type="target" position={Position.Left} className="!bg-slate-400" />
      <p className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
        {palette.label}
      </p>
      <p className="mt-0.5 truncate font-mono text-[13px] font-semibold text-ink" title={data.label}>
        {data.label}
      </p>
      {data.subtitle && <p className="mt-0.5 truncate text-[11.5px] text-ink-muted">{data.subtitle}</p>}
      <Handle type="source" position={Position.Right} className="!bg-slate-400" />
    </div>
  );
};

const NODE_TYPES = { entityNode: EntityGraphNode };

function layoutNodes(rawNodes: GraphNodePayload[], isDark: boolean): Node<CustomNodeData>[] {
  const evidenceNodes = rawNodes.filter((n) => n.node_type === 'evidence_file');
  const entityNodes = rawNodes.filter((n) => n.node_type !== 'evidence_file');

  const positioned: Node<CustomNodeData>[] = [];
  evidenceNodes.forEach((n, idx) => {
    positioned.push({
      id: n.id,
      type: 'entityNode',
      position: { x: 40, y: 40 + idx * 130 },
      data: { label: n.label, nodeType: n.node_type, subtitle: n.subtitle, isDark },
    });
  });

  const cols = Math.max(1, Math.ceil(Math.sqrt(entityNodes.length)));
  entityNodes.forEach((n, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    positioned.push({
      id: n.id,
      type: 'entityNode',
      position: { x: 380 + col * 280, y: 40 + row * 125 },
      data: { label: n.label, nodeType: n.node_type, subtitle: n.subtitle, isDark },
    });
  });

  return positioned;
}

export const GraphPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [graph, setGraph] = useState<CaseGraphResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enabledTypes, setEnabledTypes] = useState<Record<string, boolean>>({});
  const [selectedNode, setSelectedNode] = useState<GraphNodePayload | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdgePayload | null>(null);

  const loadGraph = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError('');
    try {
      const data = await sakshyaApi.getGraph(caseId);
      setGraph(data);
      const initialTypes: Record<string, boolean> = {};
      data.nodes.forEach((n) => {
        initialTypes[n.node_type] = true;
      });
      setEnabledTypes(initialTypes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load relationship graph.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!graph) return { flowNodes: [], flowEdges: [] };
    const visibleRawNodes = graph.nodes.filter((n) => enabledTypes[n.node_type] !== false);
    const visibleIds = new Set(visibleRawNodes.map((n) => n.id));
    const visibleRawEdges = graph.edges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
    );

    const nodes = layoutNodes(visibleRawNodes, isDark);
    const edges: Edge[] = visibleRawEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.relationship_type.replaceAll('_', ' ').toLowerCase(),
      style: {
        stroke:
          e.relationship_type === 'CANDIDATE_MATCH'
            ? isDark
              ? '#FBBF24'
              : '#B45309'
            : isDark
              ? '#60A5FA'
              : '#475569',
        strokeWidth: 1.75,
        strokeDasharray: e.relationship_type === 'CANDIDATE_MATCH' ? '4 3' : undefined,
      },
      labelStyle: { fontSize: 11, fill: isDark ? '#CBD5E1' : '#334155', fontWeight: 500 },
    }));

    return { flowNodes: nodes, flowEdges: edges };
  }, [graph, enabledTypes, isDark]);

  const relatedEdges = useMemo(() => {
    if (!graph || !selectedNode) return [];
    return graph.edges.filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );
  }, [graph, selectedNode]);

  if (loading) return <LoadingState label="Building evidence relationship graph..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadGraph} />;

  const activeStyles = isDark ? NODE_TYPE_STYLES_DARK : NODE_TYPE_STYLES_LIGHT;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-[12.5px] font-semibold uppercase tracking-wider text-teal">
            Correlation Network
          </p>
          <h1 className="mt-1 font-display text-page font-bold tracking-tight text-ink">
            Evidence Relationship Graph
          </h1>
          <p className="mt-1.5 text-support text-ink-muted">
            Every connection is grounded in source extraction or segment co-occurrence. Click any
            node or edge to inspect its supporting basis.
          </p>
        </div>
        {graph && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{graph.summary.node_count} nodes</Badge>
            <Badge tone="neutral">{graph.summary.edge_count} edges</Badge>
            <Badge tone="teal">{graph.summary.connected_components} components</Badge>
          </div>
        )}
      </div>

      {!graph || graph.nodes.length === 0 ? (
        <EmptyState
          icon={<Share2 className="h-6 w-6" />}
          title="No graph entities available yet"
          description="Upload and process evidence files to visualize explainable relationships across phone numbers, UPI IDs, URLs, and transactions."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {Object.keys(enabledTypes).map((t) => {
              const active = enabledTypes[t] !== false;
              const styleInfo = activeStyles[t];
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEnabledTypes((prev) => ({ ...prev, [t]: !active }))}
                  className={`rounded-xl border px-3.5 py-1.5 text-[13.5px] font-medium transition-all ${
                    active
                      ? 'border-accent-border bg-accent-subtle text-ink shadow-xs'
                      : 'border-border bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {styleInfo?.label || t}
                </button>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="h-[600px] overflow-hidden rounded-2xl border border-border-strong bg-void shadow-elevated lg:col-span-8">
              <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                nodeTypes={NODE_TYPES}
                fitView
                onNodeClick={(_evt, node) => {
                  const found = graph.nodes.find((n) => n.id === node.id) || null;
                  setSelectedNode(found);
                  setSelectedEdge(null);
                }}
                onEdgeClick={(_evt, edge) => {
                  const found = graph.edges.find((e) => e.id === edge.id) || null;
                  setSelectedEdge(found);
                  setSelectedNode(null);
                }}
              >
                <Background
                  color={isDark ? 'rgba(99, 102, 241, 0.25)' : '#CBD5E1'}
                  gap={22}
                />
                <Controls />
                <MiniMap
                  zoomable
                  pannable
                  nodeColor={isDark ? '#3B82F6' : '#2563EB'}
                  maskColor={isDark ? 'rgba(4, 8, 20, 0.65)' : 'rgba(241, 245, 249, 0.65)'}
                />
              </ReactFlow>
            </div>

            <Card variant="neon" className="h-[600px] overflow-y-auto lg:col-span-4" padding="lg">
              <CardHeader
                title="Provenance Inspector"
                subtitle="Supporting basis & source link"
                action={<Info className="h-4.5 w-4.5 text-teal" />}
              />
              {selectedEdge ? (
                <div className="mt-5 space-y-4 text-[14px]">
                  <Badge tone="accent">{selectedEdge.relationship_type}</Badge>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">Source Evidence</p>
                    <p className="mt-1 font-semibold text-ink">
                      {selectedEdge.evidence_filename || selectedEdge.evidence_id}
                    </p>
                    <p className="font-mono text-[12.5px] text-ink-muted">
                      {selectedEdge.source_reference}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">Supporting Basis</p>
                    <p className="mt-1 leading-relaxed text-ink-secondary">
                      {selectedEdge.supporting_basis}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">Confidence Basis</p>
                    <p className="mt-1 font-mono text-[12.5px] text-ink-muted">
                      {selectedEdge.confidence_basis}
                    </p>
                  </div>
                </div>
              ) : selectedNode ? (
                <div className="mt-5 space-y-4 text-[14px]">
                  <Badge tone="info">
                    {activeStyles[selectedNode.node_type]?.label || selectedNode.node_type}
                  </Badge>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">Identifier</p>
                    <p className="mt-1 break-all font-mono font-semibold text-teal">
                      {selectedNode.label}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-ink-muted">
                      Connected Evidence Relationships ({relatedEdges.length})
                    </p>
                    <div className="mt-2.5 space-y-2.5">
                      {relatedEdges.map((edge) => (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => setSelectedEdge(edge)}
                          className="w-full rounded-xl border border-border bg-void p-3 text-left transition-colors hover:border-border-glow hover:bg-surface-elevated"
                        >
                          <p className="font-mono text-[11.5px] font-semibold text-teal">
                            {edge.relationship_type}
                          </p>
                          <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
                            {edge.supporting_basis}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-5 text-[14.5px] leading-relaxed text-ink-muted">
                  Click any node or connecting line on the graph canvas to inspect its source
                  evidence reference and supporting explanation.
                </p>
              )}
            </Card>
          </div>
        </>
      )}
    </PageTransition>
  );
};
