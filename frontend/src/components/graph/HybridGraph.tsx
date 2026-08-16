// ==============================================================================
// Project ARGUS-INT - Hybrid Graph Visualizer
// ==============================================================================

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph2D, { type ForceGraphMethods } from 'react-force-graph-2d';
import { useAppStore } from '@/lib/store';
import type { GraphEdge, GraphNode } from '@/lib/contracts';

interface HybridGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface RenderNode {
  id: string;
  label: string;
  type: GraphNode['type'];
  val: number;
  x?: number;
  y?: number;
}

interface RenderLink {
  source: string | RenderNode;
  target: string | RenderNode;
  type: string;
  confidence: number;
}

type PositionedNode = RenderNode & { x: number; y: number };

function isPositionedNode(value: RenderLink['source']): value is PositionedNode {
  return typeof value === 'object' && value !== null && typeof value.x === 'number' && typeof value.y === 'number';
}

export function HybridGraph({ nodes, edges }: HybridGraphProps) {
  const graphRef = useRef<ForceGraphMethods<RenderNode, RenderLink> | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const selectedNodeId = useAppStore((state) => state.selectedNodeId);
  const selectNode = useAppStore((state) => state.selectNode);

  useEffect(() => {
    if (!containerRef.current) return;
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  const nodeColors: Record<GraphNode['type'], string> = {
    email: '#00d4ff',
    username: '#00ff41',
    ip: '#ff6b00',
    domain: '#ffd700',
    wallet: '#a855f7',
    person: '#ff69b4',
    service: '#888888',
    phone: '#20b2aa',
  };

  const graphData = useMemo(() => ({
    nodes: nodes.map<RenderNode>((node) => ({
      id: node.id,
      label: node.label,
      type: node.type,
      val: node.type === 'person' ? 6 : 4,
    })),
    links: edges.map<RenderLink>((edge) => ({
      source: edge.source,
      target: edge.target,
      type: edge.type,
      confidence: edge.confidence,
    })),
  }), [edges, nodes]);

  const isHighDensity = graphData.nodes.length > 500;

  const drawNode = (node: RenderNode, context: CanvasRenderingContext2D, globalScale: number) => {
    if (typeof node.x !== 'number' || typeof node.y !== 'number') return;
    const label = node.label || node.id;
    const radius = node.val;
    const isSelected = node.id === selectedNodeId;

    context.beginPath();
    context.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);
    context.fillStyle = nodeColors[node.type];
    context.fill();

    if (isSelected) {
      context.beginPath();
      context.arc(node.x, node.y, radius + 4, 0, 2 * Math.PI, false);
      context.strokeStyle = '#00ff41';
      context.lineWidth = 1.5;
      context.stroke();
    }

    if (globalScale > 1.2 && !isHighDensity) {
      context.font = `${11 / globalScale}px var(--font-mono)`;
      context.textAlign = 'center';
      context.textBaseline = 'top';
      context.fillStyle = 'rgba(255, 255, 255, 0.85)';
      context.fillText(label, node.x, node.y + radius + 2);
    }
  };

  const drawLink = (link: RenderLink, context: CanvasRenderingContext2D) => {
    const source = link.source;
    const target = link.target;
    if (!isPositionedNode(source) || !isPositionedNode(target)) return;
    const confidence = Math.min(1, Math.max(0, link.confidence));

    context.beginPath();
    context.moveTo(source.x, source.y);
    context.lineTo(target.x, target.y);
    context.strokeStyle = `rgba(42, 42, 56, ${confidence || 0.5})`;
    context.lineWidth = (confidence || 0.5) * 2;
    context.stroke();
  };

  return (
    <div ref={containerRef} className="graph-container">
      <ForceGraph2D<RenderNode, RenderLink>
        ref={graphRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={graphData}
        nodeCanvasObject={drawNode}
        linkCanvasObject={drawLink}
        nodePointerAreaPaint={(node, color, context) => {
          if (typeof node.x !== 'number' || typeof node.y !== 'number') return;
          context.beginPath();
          context.arc(node.x, node.y, node.val + 2, 0, 2 * Math.PI);
          context.fillStyle = color;
          context.fill();
        }}
        onNodeClick={(node) => selectNode(String(node.id))}
        onBackgroundClick={() => selectNode(null)}
        cooldownTicks={100}
        d3AlphaDecay={0.03}
        d3VelocityDecay={0.08}
      />
    </div>
  );
}

export default HybridGraph;
