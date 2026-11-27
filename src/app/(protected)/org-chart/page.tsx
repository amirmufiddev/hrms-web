'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { designationsApi } from '@/lib/api';
import { OrgChartFlow } from '@/components/org-chart/OrgChartFlow';
import { AssignPositionModal } from '@/components/org-chart/AssignPositionModal';
import { Designation } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { cn, formatDesignationLabel } from '@/lib/utils';
import {
  RefreshCw,
  Network,
  ChevronDown,
  ChevronRight,
  User,
  Search,
  ZoomIn,
  ZoomOut,
  GitFork,
  ListTree,
} from 'lucide-react';
import toast from 'react-hot-toast';

export interface OrgNode {
  id: string;
  name: string;
  employeeCode: string;
  designation: string;
  department: string;
  email: string;
  children: OrgNode[];
}

function OrgTreeNodeItem({
  node,
  depth,
  searchQuery,
  expandedNodes,
  toggleExpand,
}: {
  node: OrgNode;
  depth: number;
  searchQuery: string;
  expandedNodes: Set<string>;
  toggleExpand: (id: string) => void;
}) {
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = expandedNodes.has(node.id);
  const matchesSearch =
    !searchQuery ||
    node.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    node.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
    node.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
    node.department.toLowerCase().includes(searchQuery.toLowerCase());

  const childMatchesSearch = (n: OrgNode): boolean => {
    if (
      n.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.department.toLowerCase().includes(searchQuery.toLowerCase())
    )
      return true;
    return (n.children || []).some(childMatchesSearch);
  };

  const shouldShow = !searchQuery || matchesSearch || childMatchesSearch(node);
  if (!shouldShow) return null;

  const highlight = searchQuery && matchesSearch;

  return (
    <div className={cn(depth > 0 && 'ml-6 border-l-2 border-warm-200 pl-4')}>
      <div
        className={cn(
          'flex items-start gap-3 py-2 px-3 rounded-lg transition-colors group',
          highlight ? 'bg-primary-50 ring-1 ring-primary-200' : 'hover:bg-warm-50',
        )}
      >
        {/* Expand/Collapse */}
        <button
          onClick={() => hasChildren && toggleExpand(node.id)}
          className={cn(
            'mt-1 p-0.5 rounded transition-colors flex-shrink-0',
            hasChildren
              ? 'text-warm-400 hover:text-warm-600 hover:bg-warm-200 cursor-pointer'
              : 'text-transparent cursor-default',
          )}
          aria-label={hasChildren ? (isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`) : undefined}
        >
          {hasChildren ? (
            isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )
          ) : (
            <User className="w-4 h-4 text-warm-300" />
          )}
        </button>

        {/* Avatar */}
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary-100 to-primary-200 flex-shrink-0">
          <span className="text-primary-700 font-semibold text-sm">
            {node.name.charAt(0)}
          </span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-warm-900 text-sm">{node.name}</span>
            <span className="text-xs text-warm-400">{node.employeeCode}</span>
            {hasChildren && (
              <span className="text-xs bg-warm-100 text-warm-500 px-1.5 py-0.5 rounded-full">
                {node.children.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-warm-500 mt-0.5">
            {node.designation && <span>{formatDesignationLabel(node.designation, '')}</span>}
            {node.designation && node.department && <span>·</span>}
            {node.department && <span>{node.department}</span>}
          </div>
        </div>
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div className="mt-1">
          {node.children.map((child) => (
            <OrgTreeNodeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              searchQuery={searchQuery}
              expandedNodes={expandedNodes}
              toggleExpand={toggleExpand}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function countDesignations(items: Designation[]): number {
  let count = 0;
  const walk = (list: Designation[]) => {
    for (const item of list) {
      count++;
      if (item.children && item.children.length > 0) {
        walk(item.children);
      }
    }
  };
  walk(items);
  return count;
}

function countDesignationEmployees(items: Designation[]): number {
  let count = 0;
  const walk = (list: Designation[]) => {
    for (const item of list) {
      count += item.employees?.length || item._count?.employees || 0;
      if (item.children && item.children.length > 0) {
        walk(item.children);
      }
    }
  };
  walk(items);
  return count;
}

function collectAllIds(nodes: OrgNode[]): string[] {
  return nodes.flatMap((n) => [n.id, ...collectAllIds(n.children || [])]);
}

function designationToOrgNode(item: Designation): OrgNode {
  const holder = item.employees?.[0];
  const holderName = holder
    ? `${holder.firstName} ${holder.lastName}`.trim()
    : '';
  return {
    id: item.id,
    name: holderName || item.name,
    employeeCode: holder?.employeeCode || item.code || '',
    designation: item.name,
    department: item.department?.name || '',
    email: holder?.email || '',
    children: (item.children || []).map(designationToOrgNode),
  };
}

type ViewMode = 'flow' | 'list';

function findDesignationById(items: Designation[], id: string | null): Designation | null {
  if (!id) return null;
  for (const item of items) {
    if (item.id === id) return item;
    const child = findDesignationById(item.children || [], id);
    if (child) return child;
  }
  return null;
}

export default function OrgChartPage() {
  const { isAdmin, hasPermission } = useAuth();
  const canAssignPosition = hasPermission('positions:update') || isAdmin;
  const [designationsTree, setDesignationsTree] = useState<Designation[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('flow');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [assignPositionId, setAssignPositionId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const desigRes = await designationsApi.getTree();
      const desigData = desigRes.data || [];
      setDesignationsTree(desigData);
      const orgNodes = desigData.map(designationToOrgNode);
      setExpandedNodes(new Set(collectAllIds(orgNodes)));
    } catch (error) {
      console.error('Failed to load org chart:', error);
      toast.error('Failed to load org chart');
    } finally {
      setLoading(false);
    }
  };

  const syncFromSso = async () => {
    setSyncing(true);
    try {
      const res = await designationsApi.syncFromSso();
      const { departments, positions } = res.data;
      toast.success(
        `Synced from SSO: ${positions} positions, ${departments} departments`,
      );
      await loadData();
    } catch (error) {
      console.error('Failed to sync org chart from SSO:', error);
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Failed to sync from SSO';
      toast.error(Array.isArray(message) ? message.join(', ') : message);
    } finally {
      setSyncing(false);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const listTree = designationsTree.map(designationToOrgNode);
  const expandAll = () => setExpandedNodes(new Set(collectAllIds(listTree)));
  const collapseAll = () => setExpandedNodes(new Set());

  const totalEmployees = countDesignationEmployees(designationsTree);
  const totalPositions = countDesignations(designationsTree);
  const topLevelCount = designationsTree.length;
  const assignNode = findDesignationById(designationsTree, assignPositionId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-warm-900 flex items-center gap-2">
            <Network className="w-7 h-7 text-primary-600" />
            Organization Chart
          </h1>
          <p className="text-warm-600 mt-1">
            {totalPositions > 0 ? `${totalPositions} positions · ` : ''}{totalEmployees} employees · {topLevelCount} top-level
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-lg bg-warm-100 p-1 border border-warm-200">
            <button
              type="button"
              onClick={() => setViewMode('flow')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all',
                viewMode === 'flow'
                  ? 'bg-white text-warm-900 shadow-sm'
                  : 'text-warm-600 hover:text-warm-900',
              )}
              data-testid="view-mode-flow-btn"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Interactive Tree</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all',
                viewMode === 'list'
                  ? 'bg-white text-warm-900 shadow-sm'
                  : 'text-warm-600 hover:text-warm-900',
              )}
              data-testid="view-mode-list-btn"
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>List Hierarchy</span>
            </button>
          </div>

          {viewMode === 'list' && (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={expandAll}>
                <ZoomIn className="w-4 h-4 mr-1" />
                Expand All
              </Button>
              <Button variant="secondary" size="sm" onClick={collapseAll}>
                <ZoomOut className="w-4 h-4 mr-1" />
                Collapse
              </Button>
            </div>
          )}

          {canAssignPosition && (
            <Button
              variant="primary"
              onClick={syncFromSso}
              loading={syncing}
              disabled={loading}
              data-testid="sync-from-sso-btn"
            >
              <RefreshCw className={cn('w-4 h-4 mr-2', syncing && 'animate-spin')} />
              Sync from SSO
            </Button>
          )}

          <Button variant="secondary" onClick={loadData} disabled={loading || syncing}>
            <RefreshCw className={cn('w-4 h-4 mr-2', loading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="flex items-center justify-center py-20" data-testid="org-chart-loading">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : designationsTree.length === 0 ? (
        <div data-testid="org-chart-empty">
          <Card>
            <CardContent className="py-16 text-center">
              <Network className="w-16 h-16 text-warm-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-warm-900 mb-2">No Organization Structure Found</h3>
              <p className="text-warm-600 mb-4">Positions have not been synced from SSO yet.</p>
              {canAssignPosition && (
                <Button
                  onClick={syncFromSso}
                  loading={syncing}
                  data-testid="sync-from-sso-empty-btn"
                >
                  Sync from SSO
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      ) : viewMode === 'flow' ? (
        <div className="w-full" data-testid="org-chart-flow-wrapper">
          <OrgChartFlow
            data={designationsTree}
            className="h-[700px]"
            onAssign={canAssignPosition ? (id) => setAssignPositionId(id) : undefined}
          />
          <AssignPositionModal
            isOpen={Boolean(assignPositionId)}
            onClose={() => setAssignPositionId(null)}
            positionId={assignNode?.id || ''}
            positionTitle={assignNode?.name || ''}
            positionCode={assignNode?.code}
            assigned={(assignNode?.employees || []).map((e) => ({
              id: e.id,
              name: `${e.firstName || ''} ${e.lastName || ''}`.trim() || e.employeeCode || e.id,
              employeeCode: e.employeeCode,
            }))}
            onAssigned={() => { void loadData(); }}
          />
        </div>
      ) : (
        <div className="space-y-4" data-testid="org-chart-list-wrapper">
          {/* Search for List View */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-warm-400" />
            <input
              type="text"
              placeholder="Search by name, code, designation, or department..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value) expandAll();
              }}
              className="w-full pl-10 pr-4 py-2 border border-warm-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <Card>
            <CardContent className="py-4">
              {listTree.map((root) => (
                <OrgTreeNodeItem
                  key={root.id}
                  node={root}
                  depth={0}
                  searchQuery={searchQuery}
                  expandedNodes={expandedNodes}
                  toggleExpand={toggleExpand}
                />
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
