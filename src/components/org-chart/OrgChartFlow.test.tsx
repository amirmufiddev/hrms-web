import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OrgChartFlow } from './OrgChartFlow';
import { Designation } from '@/types';
import { convertHierarchyToFlow, getLayoutedElements, collectCollapsedParentIds } from './use-org-flow-layout';

// Mock lucide-react icons
jest.mock('lucide-react', () => new Proxy({}, {
  get: (_target, prop) => {
    if (prop === '__esModule') return true;
    return (props: any) => <span data-testid={`icon-${String(prop)}`} {...props} />;
  },
}));

// Mock @xyflow/react components and hooks for standard testing environment
jest.mock('@xyflow/react', () => {
  const actual = jest.requireActual('@xyflow/react');
  return {
    ...actual,
    ReactFlow: ({ nodes, nodeTypes, children }: any) => (
      <div data-testid="mock-react-flow">
        <div data-testid="nodes-container">
          {nodes.map((node: any) => {
            const NodeComponent = nodeTypes?.[node.type] || (() => <div>DefaultNode</div>);
            return (
              <div key={node.id} data-testid={`rendered-node-${node.id}`} style={{ position: 'absolute', transform: `translate(${node.position.x}px, ${node.position.y}px)` }}>
                <NodeComponent
                  id={node.id}
                  data={node.data}
                  selected={node.selected}
                  type={node.type}
                  zIndex={0}
                  isConnectable={false}
                  xPos={node.position.x}
                  yPos={node.position.y}
                  dragging={false}
                />
              </div>
            );
          })}
        </div>
        {children}
      </div>
    ),
    useReactFlow: () => ({
      fitView: jest.fn(),
      zoomIn: jest.fn(),
      zoomOut: jest.fn(),
      setCenter: jest.fn(),
    }),
    Background: () => <div data-testid="mock-background" />,
    Controls: () => <div data-testid="mock-controls" />,
    MiniMap: () => <div data-testid="mock-minimap" />,
    Handle: (props: any) => <div data-testid={`handle-${props.type}`} {...props} />,
  };
});

const mockDesignations: Designation[] = [
  {
    id: 'desig-ceo',
    tenantId: 'tenant-1',
    name: 'Chief Executive Officer',
    code: 'CEO',
    level: 'COMPANY',
    ssoPositionId: 'sso-1',
    parentId: null,
    departmentId: null,
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    _count: { employees: 1 },
  },
  {
    id: 'desig-vp-tech',
    tenantId: 'tenant-1',
    name: 'VP of Technology',
    code: 'VP-TECH',
    level: 'DIVISION',
    ssoPositionId: 'sso-2',
    parentId: 'desig-ceo',
    departmentId: 'dept-div-tech',
    department: {
      id: 'dept-div-tech',
      tenantId: 'tenant-1',
      name: 'Technology Division',
      code: 'TECH-DIV',
      classification: 'DIVISION',
      isActive: true,
    },
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    _count: { employees: 2 },
  },
  {
    id: 'desig-swe',
    tenantId: 'tenant-1',
    name: 'Software Engineer',
    code: 'SWE',
    level: 'DEPARTMENT',
    ssoPositionId: 'sso-3',
    parentId: 'desig-vp-tech',
    departmentId: 'dept-eng',
    department: {
      id: 'dept-eng',
      tenantId: 'tenant-1',
      name: 'Engineering Department',
      code: 'ENG-DEPT',
      classification: 'DEPARTMENT',
      isActive: true,
    },
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    _count: { employees: 4 },
  },
];

describe('OrgChartFlow Component & Dagre Layout', () => {
  it('calculates Dagre top-to-bottom layout correctly', () => {
    const { nodes, edges } = convertHierarchyToFlow(mockDesignations);
    expect(nodes.length).toBe(3);
    expect(edges.length).toBe(2);

    // Root node (CEO) should be placed higher (smaller Y) than child nodes
    const ceoNode = nodes.find((n) => n.id === 'desig-ceo');
    const vpNode = nodes.find((n) => n.id === 'desig-vp-tech');
    const sweNode = nodes.find((n) => n.id === 'desig-swe');

    expect(ceoNode).toBeDefined();
    expect(vpNode).toBeDefined();
    expect(sweNode).toBeDefined();

    expect(ceoNode!.position.y).toBeLessThan(vpNode!.position.y);
    expect(vpNode!.position.y).toBeLessThan(sweNode!.position.y);
  });

  it('does not treat a flat getAll() list with children arrays as extra roots', () => {
    const flatWithChildrenInclude: Designation[] = [
      {
        ...mockDesignations[0],
        children: [mockDesignations[1]],
      },
      {
        ...mockDesignations[1],
        children: [mockDesignations[2]],
      },
      {
        ...mockDesignations[2],
        children: [],
      },
    ];

    const { nodes, edges } = convertHierarchyToFlow(flatWithChildrenInclude);

    expect(nodes.map((n) => n.id)).toEqual(['desig-ceo', 'desig-vp-tech', 'desig-swe']);
    expect(edges).toHaveLength(2);
    expect(nodes.filter((n) => !n.data.parentId)).toHaveLength(1);
  });

  it('maps nested SSO designation tree fields (department object, employee first/last name)', () => {
    const nestedTree: Designation[] = [
      {
        id: 'desig-ceo',
        tenantId: 'tenant-1',
        name: 'Head of GM',
        code: 'HGM',
        level: 'COMPANY',
        parentId: null,
        departmentId: null,
        isActive: true,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        employees: [
          { id: 'emp-1', firstName: 'Faris', lastName: 'Priyanto', employeeCode: 'EMP001' },
        ],
        children: [
          {
            id: 'desig-div',
            tenantId: 'tenant-1',
            name: 'Head of Division ICT',
            code: 'HOD-ICT',
            level: 'DIVISION',
            parentId: 'desig-ceo',
            department: { id: 'dept-1', tenantId: 'tenant-1', name: 'ICT', code: 'ICT', isActive: true },
            isActive: true,
            createdAt: '2026-01-01',
            updatedAt: '2026-01-01',
            employees: [
              { id: 'emp-2', firstName: 'Bagas', lastName: 'Prakarsa', employeeCode: 'EMP002' },
            ],
            children: [
              {
                id: 'desig-staff',
                tenantId: 'tenant-1',
                name: 'Ticketing Staff',
                code: 'TCK',
                level: 'DEPARTMENT',
                parentId: 'desig-div',
                department: { id: 'dept-2', tenantId: 'tenant-1', name: 'Ticketing', code: 'TCK', isActive: true },
                isActive: true,
                createdAt: '2026-01-01',
                updatedAt: '2026-01-01',
                employees: [
                  { id: 'emp-3', firstName: 'Sandi', lastName: 'Rusnawan', employeeCode: 'EMP003' },
                ],
                children: [],
              },
            ],
          },
        ],
      },
    ];

    const { nodes, edges } = convertHierarchyToFlow(nestedTree);

    expect(nodes).toHaveLength(3);
    expect(edges).toHaveLength(2);
    expect(nodes.filter((n) => !n.data.parentId)).toHaveLength(1);

    const ceo = nodes.find((n) => n.id === 'desig-ceo');
    const staff = nodes.find((n) => n.id === 'desig-staff');
    expect(ceo?.data.title).toBe('Head of GM');
    expect(ceo?.data.employees?.[0].name).toBe('Faris Priyanto');
    expect(staff?.data.departmentName).toBe('Ticketing');
    expect(staff?.data.parentId).toBe('desig-div');
    expect(staff?.position.y).toBeGreaterThan(ceo!.position.y);
  });

  it('keeps sibling order from the SSO tree instead of sorting by level', () => {
    const ssoOrder: Designation[] = [
      {
        id: 'desig-root',
        tenantId: 'tenant-1',
        name: 'Executive Board',
        code: 'EXEC',
        level: 'COMPANY',
        parentId: null,
        isActive: true,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        children: [
          {
            id: 'desig-child-dept',
            tenantId: 'tenant-1',
            name: 'Dept A',
            code: 'A-DEPT',
            level: 'DEPARTMENT',
            parentId: 'desig-root',
            isActive: true,
            createdAt: '2026-01-01',
            updatedAt: '2026-01-01',
            children: [],
          },
          {
            id: 'desig-child-div',
            tenantId: 'tenant-1',
            name: 'Division B',
            code: 'B-DIV',
            level: 'DIVISION',
            parentId: 'desig-root',
            isActive: true,
            createdAt: '2026-01-01',
            updatedAt: '2026-01-01',
            children: [],
          },
        ],
      },
    ];

    const { nodes } = convertHierarchyToFlow(ssoOrder);
    const ids = nodes.map((node) => node.id);
    expect(ids.indexOf('desig-child-dept')).toBeLessThan(ids.indexOf('desig-child-div'));
  });

  it('collectCollapsedParentIds returns every node that has children', () => {
    expect([...collectCollapsedParentIds(mockDesignations)].sort()).toEqual([
      'desig-ceo',
      'desig-vp-tech',
    ]);
  });

  it('starts expanded so the hierarchy matches the SSO chart', () => {
    render(<OrgChartFlow data={mockDesignations} />);
    expect(screen.getByText('Chief Executive Officer')).toBeInTheDocument();
    expect(screen.getByText('VP of Technology')).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
  });

  it('hides a collapsed branch and reveals it again one level at a time', () => {
    render(<OrgChartFlow data={mockDesignations} />);
    fireEvent.click(screen.getByRole('button', { name: /collapse all/i }));

    fireEvent.click(
      screen.getByRole('button', { name: /expand subordinates of Chief Executive Officer/i }),
    );
    expect(screen.getByText('VP of Technology')).toBeInTheDocument();
    expect(screen.queryByText('Software Engineer')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /expand subordinates of VP of Technology/i }),
    );
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
  });

  it('renders all designation nodes and toolbars', () => {
    render(<OrgChartFlow data={mockDesignations} />);

    // Container & mock controls
    expect(screen.getByTestId('org-chart-flow-container')).toBeInTheDocument();
    expect(screen.getByTestId('mock-background')).toBeInTheDocument();
    expect(screen.getByTestId('mock-controls')).toBeInTheDocument();
    expect(screen.getByTestId('mock-minimap')).toBeInTheDocument();

    // Expand all to reveal nested nodes
    fireEvent.click(screen.getByRole('button', { name: /expand all/i }));

    // Node content
    expect(screen.getByText('Chief Executive Officer')).toBeInTheDocument();
    expect(screen.getByText('VP of Technology')).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();

    // Department & codes
    expect(screen.getByText('CEO')).toBeInTheDocument();
    expect(screen.getByText('VP-TECH')).toBeInTheDocument();
    expect(screen.getByText('SWE')).toBeInTheDocument();
    expect(screen.getByText('Technology Division')).toBeInTheDocument();
    expect(screen.getByText('Engineering Department')).toBeInTheDocument();

    // Stats
    expect(screen.getByText(/3 Positions/i)).toBeInTheDocument();
    expect(screen.getByText(/7 Employees/i)).toBeInTheDocument();
  });

  it('triggers onEdit and onAddChild callbacks when action buttons are clicked', () => {
    const onEdit = jest.fn();
    const onAddChild = jest.fn();

    render(
      <OrgChartFlow
        data={mockDesignations}
        onEdit={onEdit}
        onAddChild={onAddChild}
      />
    );

    const editCeoBtn = screen.getByRole('button', { name: 'Edit Chief Executive Officer' });
    fireEvent.click(editCeoBtn);
    expect(onEdit).toHaveBeenCalledWith('desig-ceo');

    const addChildCeoBtn = screen.getByRole('button', { name: 'Add child to Chief Executive Officer' });
    fireEvent.click(addChildCeoBtn);
    expect(onAddChild).toHaveBeenCalledWith('desig-ceo');
  });

  it('filters nodes when searching in toolbar input', async () => {
    render(<OrgChartFlow data={mockDesignations} />);

    fireEvent.click(screen.getByRole('button', { name: /expand all/i }));

    const searchInput = screen.getByPlaceholderText('Search position, department, employee...');
    fireEvent.change(searchInput, { target: { value: 'Software Engineer' } });

    const sweNode = screen.getByTestId('org-node-desig-swe');
    expect(sweNode.className).toContain('ring-primary-500/20');
  });

  it('supports expand all and collapse all buttons', () => {
    render(<OrgChartFlow data={mockDesignations} />);

    const expandBtn = screen.getByRole('button', { name: /expand all/i });
    fireEvent.click(expandBtn);

    expect(screen.getByText('Software Engineer')).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: /collapse all/i });
    fireEvent.click(collapseBtn);

    expect(screen.queryByText('Software Engineer')).not.toBeInTheDocument();
    expect(screen.getByText('Chief Executive Officer')).toBeInTheDocument();
  });

  it('toggles collapse/expand for child branches', () => {
    render(<OrgChartFlow data={mockDesignations} />);

    expect(screen.getByText('VP of Technology')).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /collapse subordinates of Chief Executive Officer/i }),
    );
    expect(screen.queryByText('Software Engineer')).not.toBeInTheDocument();
    expect(screen.queryByText('VP of Technology')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /expand subordinates of Chief Executive Officer/i }),
    );
    expect(screen.getByText('VP of Technology')).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
  });

  it('applies filled green styles when a position has employees', () => {
    render(<OrgChartFlow data={mockDesignations} />);
    const ceo = screen.getByTestId('org-node-desig-ceo');
    expect(ceo).toHaveAttribute('data-filled', 'true');
    expect(ceo.className).toMatch(/bg-\[#E8F5E9\]|e8f5e9/i);
  });

  it('keeps vacant nodes white', () => {
    const vacantRoot: Designation = {
      ...mockDesignations[0],
      id: 'desig-vacant',
      name: 'Vacant Lead',
      _count: { employees: 0 },
      employees: [],
      parentId: null,
    };
    render(<OrgChartFlow data={[vacantRoot]} />);
    const node = screen.getByTestId('org-node-desig-vacant');
    expect(node).toHaveAttribute('data-filled', 'false');
    expect(node.className).toContain('bg-white');
    expect(node.className).not.toMatch(/E8F5E9/i);
  });

  it('calls onAssign when the assign button is clicked', () => {
    const onAssign = jest.fn();
    render(<OrgChartFlow data={mockDesignations} onAssign={onAssign} />);
    fireEvent.click(screen.getByRole('button', { name: 'Assign Chief Executive Officer' }));
    expect(onAssign).toHaveBeenCalledWith('desig-ceo');
  });

  it('hides assign button when onAssign is omitted', () => {
    render(<OrgChartFlow data={mockDesignations} />);
    expect(screen.queryByRole('button', { name: 'Assign Chief Executive Officer' })).not.toBeInTheDocument();
  });
});
