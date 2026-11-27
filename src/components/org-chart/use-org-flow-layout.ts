import dagre from '@dagrejs/dagre';
import { Node, Edge, Position } from '@xyflow/react';
import { Designation, PositionLevel } from '@/types';

export interface OrgEmployeeInfo {
  id: string;
  name: string;
  employeeCode?: string;
  avatarUrl?: string;
  email?: string;
}

export interface OrgNodeData extends Record<string, unknown> {
  id: string;
  title: string;
  code?: string | null;
  level?: PositionLevel | 'COMPANY' | 'DIVISION' | 'DEPARTMENT';
  departmentName?: string | null;
  departmentCode?: string | null;
  employeeCount: number;
  employees?: OrgEmployeeInfo[];
  parentId?: string | null;
  hasChildren: boolean;
  isCollapsed?: boolean;
  childCount?: number;
  onEdit?: (id: string) => void;
  onAddChild?: (parentId: string) => void;
  onDelete?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onAssign?: (id: string) => void;
}

export type OrgFlowNode = Node<OrgNodeData, 'positionOrgNode'>;

export interface OrgTreeNode {
  id: string;
  name: string;
  employeeCode?: string;
  designation?: string;
  department?: string;
  email?: string;
  level?: PositionLevel;
  code?: string | null;
  children?: OrgTreeNode[];
  employees?: OrgEmployeeInfo[];
  employeeCount?: number;
}

export interface LayoutOptions {
  direction?: 'TB' | 'LR' | 'BT' | 'RL';
  nodeWidth?: number;
  nodeHeight?: number;
  ranksep?: number;
  nodesep?: number;
}

const DEFAULT_LAYOUT_OPTIONS: Required<LayoutOptions> = {
  direction: 'TB',
  nodeWidth: 260,
  nodeHeight: 150,
  ranksep: 110,
  nodesep: 80,
};

/**
 * Calculates dagre coordinates for nodes and edges matching SSO layout algorithm
 */
export function getLayoutedElements(
  nodes: OrgFlowNode[],
  edges: Edge[],
  options: LayoutOptions = {}
): { nodes: OrgFlowNode[]; edges: Edge[] } {
  if (nodes.length === 0) {
    return { nodes: [], edges: [] };
  }

  const opts = { ...DEFAULT_LAYOUT_OPTIONS, ...options };
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  dagreGraph.setGraph({
    rankdir: opts.direction,
    nodesep: opts.nodesep,
    ranksep: opts.ranksep,
    marginx: 40,
    marginy: 40,
    align: 'UL',
    ranker: 'tight-tree',
  });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, {
      width: opts.nodeWidth,
      height: opts.nodeHeight,
    });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const isHorizontal = opts.direction === 'LR' || opts.direction === 'RL';

  // Calculate center offset identical to SSO (centers tree horizontally at x=0)
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  const placed: { id: string; cx: number; cy: number }[] = [];

  nodes.forEach((node) => {
    const n = dagreGraph.node(node.id);
    const cx = n ? n.x : 0;
    const cy = n ? n.y : 0;
    placed.push({ id: node.id, cx, cy });
    if (cx - opts.nodeWidth / 2 < minX) minX = cx - opts.nodeWidth / 2;
    if (cx + opts.nodeWidth / 2 > maxX) maxX = cx + opts.nodeWidth / 2;
  });

  const centerOffset = isFinite(minX) && isFinite(maxX) ? (minX + maxX) / 2 : 0;

  const layoutedNodes = nodes.map((node, idx) => {
    const { cx, cy } = placed[idx];
    const x = isHorizontal ? cx - opts.nodeWidth / 2 : cx - centerOffset - opts.nodeWidth / 2;
    const y = cy - opts.nodeHeight / 2;

    return {
      ...node,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      position: { x, y },
    };
  });

  return { nodes: layoutedNodes, edges };
}

export interface ConvertHierarchyOptions {
  collapsedIds?: Set<string>;
  onEdit?: (id: string) => void;
  onAddChild?: (parentId: string) => void;
  onDelete?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onAssign?: (id: string) => void;
}

function isDesignationLike(item: unknown): item is Designation {
  if (!item || typeof item !== 'object') return false;
  const row = item as Record<string, unknown>;
  if (typeof row.tenantId === 'string') return true;
  if ('ssoPositionId' in row || 'departmentId' in row) return true;
  if (row.department != null && typeof row.department === 'object') return true;
  const employees = row.employees;
  if (Array.isArray(employees) && employees[0] && typeof employees[0] === 'object' && 'firstName' in employees[0]) {
    return true;
  }
  return false;
}

function mapDesignationEmployees(item: Designation): OrgEmployeeInfo[] {
  if (!item.employees?.length) return [];
  return item.employees.map((emp) => ({
    id: emp.id,
    name: `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employeeCode || 'Employee',
    employeeCode: emp.employeeCode,
    email: emp.email,
    avatarUrl: emp.profilePictureUrl || undefined,
  }));
}

/**
 * Flatten nested or mixed Designation payloads (getTree roots OR getAll with children include)
 * into a de-duplicated list keyed by id. Nested `children` infer parentId when missing.
 */
export function flattenDesignationList(data: Designation[]): Designation[] {
  const map = new Map<string, Designation>();

  const walk = (items: Designation[], inferredParent: string | null) => {
    for (const item of items) {
      const parentId = item.parentId ?? inferredParent;
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, { ...item, parentId: parentId ?? null, children: undefined });
      } else if (!prev.parentId && parentId) {
        map.set(item.id, { ...prev, parentId });
      }
      if (item.children && item.children.length > 0) {
        walk(item.children, item.id);
      }
    }
  };

  walk(data, null);
  return Array.from(map.values());
}

export function collectCollapsedParentIds(
  data: Designation[] | OrgTreeNode[] | undefined | null,
): Set<string> {
  const ids = new Set<string>();
  if (!data || data.length === 0) return ids;

  const visit = (item: { id: string; parentId?: string | null; children?: unknown[] }) => {
    if (item.children && item.children.length > 0) {
      ids.add(item.id);
      (item.children as Array<{ id: string; parentId?: string | null; children?: unknown[] }>).forEach(visit);
    }
  };

  data.forEach((item) => {
    const rec = item as { id: string; parentId?: string | null; children?: unknown[] };
    if (rec.parentId) ids.add(rec.parentId);
    visit(rec);
  });

  return ids;
}

/**
 * Converts Designation[] or OrgTreeNode[] hierarchy into React Flow nodes and edges
 */
export function convertHierarchyToFlow(
  data: Designation[] | OrgTreeNode[],
  options: ConvertHierarchyOptions = {}
): { nodes: OrgFlowNode[]; edges: Edge[] } {
  const collapsedIds = options.collapsedIds || new Set<string>();
  const rawNodes: OrgFlowNode[] = [];
  const rawEdges: Edge[] = [];

  if (!data || data.length === 0) {
    return { nodes: [], edges: [] };
  }

  const isDesignationTree = data.some((item) => isDesignationLike(item));

  if (isDesignationTree) {
    // Treat as Designation list (flat getAll, nested getTree, or mixed with children include)
    const designations = flattenDesignationList(data as Designation[]);
    const childrenMap = new Map<string, Designation[]>();
    const parentMap = new Map<string, string | null>();

    designations.forEach((d) => {
      parentMap.set(d.id, d.parentId || null);
      if (d.parentId) {
        if (!childrenMap.has(d.parentId)) {
          childrenMap.set(d.parentId, []);
        }
        childrenMap.get(d.parentId)!.push(d);
      }
    });

    // Walk in the order returned by the SSO tree. Re-sorting by level
    // moves nodes (for example CEO) away from their SSO position.
    const visited = new Set<string>();

    const traverseFlat = (item: Designation, parentId: string | null = null, hidden: boolean = false) => {
      visited.add(item.id);
      const isCollapsed = collapsedIds.has(item.id);
      const directChildren = childrenMap.get(item.id) || [];
      const hasChildren = directChildren.length > 0;

      if (!hidden) {
        const employeesList: OrgEmployeeInfo[] = item.employees
          ? item.employees.map((emp) => ({
              id: emp.id,
              name: `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employeeCode || 'Employee',
              employeeCode: emp.employeeCode,
              email: emp.email,
              avatarUrl: emp.profilePictureUrl || undefined,
            }))
          : [];

        const nodeData: OrgNodeData = {
          id: item.id,
          title: item.name,
          code: item.code,
          level: item.level || (item.departmentId ? 'DEPARTMENT' : 'COMPANY'),
          departmentName: item.department?.name,
          departmentCode: item.department?.code,
          employeeCount: item._count?.employees || employeesList.length,
          employees: employeesList,
          parentId,
          hasChildren,
          isCollapsed,
          childCount: directChildren.length,
          onEdit: options.onEdit,
          onAddChild: options.onAddChild,
          onDelete: options.onDelete,
          onToggleCollapse: options.onToggleCollapse,
          onAssign: options.onAssign,
        };

        rawNodes.push({
          id: item.id,
          type: 'positionOrgNode',
          data: nodeData,
          position: { x: 0, y: 0 },
        });

        if (parentId) {
          rawEdges.push({
            id: `e-${parentId}-${item.id}`,
            source: parentId,
            target: item.id,
            type: 'smoothstep',
            animated: false,
            style: { stroke: '#B8B2A8', strokeWidth: 2 },
          });
        }
      }

      const shouldHideChildren = hidden || isCollapsed;
      directChildren.forEach((child) => {
        traverseFlat(child, item.id, shouldHideChildren);
      });
    };

    // Find roots (items without parent or whose parent is not in designations list)
    const allIds = new Set(designations.map((d) => d.id));
    const rootItems = designations.filter(
      (d) => !d.parentId || !allIds.has(d.parentId),
    );

    rootItems.forEach((root) => traverseFlat(root, null, false));

    // Handle any orphaned / disconnected nodes
    designations.forEach((d) => {
      if (!visited.has(d.id)) {
        traverseFlat(d, null, false);
      }
    });
  } else {
    // Nested OrgTreeNode recursive walk
    const traverse = (item: OrgTreeNode, parentId: string | null = null, hidden: boolean = false) => {
      const isCollapsed = collapsedIds.has(item.id);
      const children = item.children || [];
      const hasChildren = children.length > 0;

      if (!hidden) {
        const nodeData: OrgNodeData = {
          id: item.id,
          title: item.designation || item.name,
          code: item.code || item.employeeCode,
          level: item.level || 'DEPARTMENT',
          departmentName: item.department,
          employeeCount: item.employeeCount ?? (item.employees ? item.employees.length : (item.name ? 1 : 0)),
          employees: item.employees || (item.name ? [{ id: item.id, name: item.name, employeeCode: item.employeeCode, email: item.email }] : []),
          parentId,
          hasChildren,
          isCollapsed,
          childCount: children.length,
          onEdit: options.onEdit,
          onAddChild: options.onAddChild,
          onDelete: options.onDelete,
          onToggleCollapse: options.onToggleCollapse,
          onAssign: options.onAssign,
        };

        rawNodes.push({
          id: item.id,
          type: 'positionOrgNode',
          data: nodeData,
          position: { x: 0, y: 0 },
        });

        if (parentId) {
          rawEdges.push({
            id: `e-${parentId}-${item.id}`,
            source: parentId,
            target: item.id,
            type: 'smoothstep',
            animated: false,
            style: { stroke: '#B8B2A8', strokeWidth: 2 },
          });
        }
      }

      const shouldHideChildren = hidden || isCollapsed;
      children.forEach((child) => {
        traverse(child, item.id, shouldHideChildren);
      });
    };

    (data as OrgTreeNode[]).forEach((root) => traverse(root, null, false));
  }

  return getLayoutedElements(rawNodes, rawEdges);
}
