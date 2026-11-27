'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  BackgroundVariant,
  Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { Designation } from '@/types';
import { PositionOrgNode } from './PositionOrgNode';
import {
  convertHierarchyToFlow,
  OrgFlowNode,
  OrgTreeNode,
  collectCollapsedParentIds,
} from './use-org-flow-layout';
import { Button } from '@/components/ui/Button';
import {
  Search,
  Maximize2,
  Minimize2,
  FolderTree,
  Users,
  Layers,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OrgChartFlowProps {
  data?: Designation[] | OrgTreeNode[];
  designations?: Designation[];
  onEdit?: (id: string) => void;
  onAddChild?: (parentId: string) => void;
  onDelete?: (id: string) => void;
  onAssign?: (id: string) => void;
  className?: string;
}

const nodeTypes = {
  positionOrgNode: PositionOrgNode,
};

function OrgChartFlowInternal(props: OrgChartFlowProps) {
  const {
    data,
    designations,
    onEdit,
    onAddChild,
    onDelete,
    onAssign,
    className,
  } = props;

  const actualData = useMemo(() => designations || data || [], [designations, data]);
  const { fitView, setCenter } = useReactFlow();

  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());

  const handleToggleCollapse = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Compute flow elements with Dagre layout
  const { nodes: rawLayoutedNodes, edges: initialEdges } = useMemo(() => {
    return convertHierarchyToFlow(actualData, {
      collapsedIds,
      onEdit,
      onAddChild,
      onDelete,
      onAssign,
      onToggleCollapse: handleToggleCollapse,
    });
  }, [actualData, collapsedIds, onEdit, onAddChild, onDelete, onAssign, handleToggleCollapse]);

  // Apply search filtering / selection directly to layouted nodes
  const initialNodes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return rawLayoutedNodes.map((n) => ({ ...n, selected: false }));
    }

    return rawLayoutedNodes.map((node) => {
      const title = (node.data.title || '').toLowerCase();
      const code = (node.data.code || '').toLowerCase();
      const dept = (node.data.departmentName || '').toLowerCase();
      const empNames = (node.data.employees || [])
        .map((e) => e.name.toLowerCase())
        .join(' ');

      const isMatch =
        title.includes(query) ||
        code.includes(query) ||
        dept.includes(query) ||
        empNames.includes(query);

      return {
        ...node,
        selected: isMatch,
      };
    });
  }, [rawLayoutedNodes, searchQuery]);

  const [nodes, setNodes, onNodesChange] = useNodesState<OrgFlowNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync state whenever computed elements change
  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  // Initial fit view
  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.2, duration: 400 });
    }, 50);
    return () => clearTimeout(timer);
  }, [fitView, collapsedIds]);

  // Auto center to first match when search query changes
  useEffect(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return;

    const matchedNode = initialNodes.find((n) => n.selected);
    if (matchedNode) {
      setCenter(matchedNode.position.x + 130, matchedNode.position.y + 70, {
        zoom: 1.1,
        duration: 500,
      });
    }
  }, [searchQuery, initialNodes, setCenter]);

  // Expand All / Collapse All
  const handleExpandAll = useCallback(() => {
    setCollapsedIds(new Set());
  }, []);

  const handleCollapseAll = useCallback(() => {
    setCollapsedIds(collectCollapsedParentIds(actualData));
  }, [actualData]);

  // Statistics
  const stats = useMemo(() => {
    let totalPositions = 0;
    let totalEmployees = 0;
    let companyLevel = 0;
    let divLevel = 0;
    let deptLevel = 0;

    const countItem = (item: any) => {
      totalPositions += 1;
      const count = item._count?.employees ?? item.employeeCount ?? (item.employees?.length || (item.name && item.employeeCode ? 1 : 0));
      totalEmployees += count;

      const lvl = item.level || (item.departmentId ? 'DEPARTMENT' : 'COMPANY');
      if (lvl === 'COMPANY') companyLevel += 1;
      else if (lvl === 'DIVISION') divLevel += 1;
      else deptLevel += 1;

      if (item.children && Array.isArray(item.children)) {
        item.children.forEach(countItem);
      }
    };

    if (Array.isArray(actualData)) {
      const isNested = actualData.some((d: any) => Array.isArray(d.children));
      if (isNested) {
        actualData.forEach(countItem);
      } else {
        actualData.forEach((item: any) => {
          totalPositions += 1;
          totalEmployees += item._count?.employees || 0;
          const lvl = item.level || (item.departmentId ? 'DEPARTMENT' : 'COMPANY');
          if (lvl === 'COMPANY') companyLevel += 1;
          else if (lvl === 'DIVISION') divLevel += 1;
          else deptLevel += 1;
        });
      }
    }

    return { totalPositions, totalEmployees, companyLevel, divLevel, deptLevel };
  }, [actualData]);

  return (
    <div
      className={cn(
        'relative flex flex-col w-full h-[650px] bg-warm-50 rounded-xl border border-warm-200 overflow-hidden',
        className
      )}
      data-testid="org-chart-flow-container"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-white border-b border-warm-200 z-10">
        {/* Search */}
        <div className="relative min-w-[260px] max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-warm-400" />
          <input
            type="text"
            placeholder="Search position, department, employee..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-warm-50 border border-warm-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
          />
        </div>

        {/* Stats summary badges */}
        <div className="hidden sm:flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warm-100 text-warm-700 font-medium">
            <FolderTree className="w-3.5 h-3.5 text-warm-500" />
            <span>{stats.totalPositions} Positions</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium ring-1 ring-inset ring-emerald-200">
            <Users className="w-3.5 h-3.5" />
            <span>{stats.totalEmployees} Employees</span>
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExpandAll}
            title="Expand all branches"
          >
            <Maximize2 className="w-3.5 h-3.5 mr-1" />
            <span>Expand All</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleCollapseAll}
            title="Collapse all branches"
          >
            <Minimize2 className="w-3.5 h-3.5 mr-1" />
            <span>Collapse All</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fitView({ padding: 0.2, duration: 300 })}
            title="Fit to Screen"
          >
            <Layers className="w-3.5 h-3.5 mr-1" />
            <span>Fit View</span>
          </Button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1 w-full h-full relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          minZoom={0.2}
          maxZoom={1.8}
          defaultViewport={{ x: 0, y: 0, zoom: 0.9 }}
          attributionPosition="bottom-left"
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={18}
            size={1.2}
            color="#DDD9D2"
          />
          <Controls
            showInteractive={false}
            className="!bg-white !border-warm-200 !shadow-soft !rounded-lg"
          />
          <MiniMap
            nodeColor={(node: Node) => {
              const count = (node.data as { employeeCount?: number; employees?: unknown[] })?.employeeCount ?? 0;
              const emps = (node.data as { employees?: unknown[] })?.employees ?? [];
              return count > 0 || emps.length > 0 ? '#4CAF50' : '#9C9590';
            }}
            maskColor="rgba(250, 250, 247, 0.7)"
            className="!bg-white !border !border-warm-200 !rounded-lg !shadow-soft"
          />
        </ReactFlow>
      </div>
    </div>
  );
}

export function OrgChartFlow(props: OrgChartFlowProps) {
  return (
    <ReactFlowProvider>
      <OrgChartFlowInternal {...props} />
    </ReactFlowProvider>
  );
}
export default OrgChartFlow;
