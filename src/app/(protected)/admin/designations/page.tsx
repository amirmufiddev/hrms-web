'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { FormRow, FormGrid } from '@/components/ui/FormRow';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { OrgChartFlow } from '@/components/org-chart/OrgChartFlow';
import { designationsApi, departmentsApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Can } from '@/components/Can';
import {
    RefreshCw,
    Briefcase,
    Search,
    Info,
    ShieldCheck,
    Plus,
    Edit2,
    Trash2,
    Table,
    GitFork,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Designation, Department, PositionLevel } from '@/types';

const LEVEL_OPTIONS = [
    { value: 'COMPANY', label: 'Company' },
    { value: 'DIVISION', label: 'Division' },
    { value: 'DEPARTMENT', label: 'Department' },
];

const emptyFormData = {
    name: '',
    code: '',
    departmentId: '',
    parentId: '',
    level: 'COMPANY' as PositionLevel,
    description: '',
};

type ViewMode = 'table' | 'tree';

export default function DesignationsPage() {
    const [designations, setDesignations] = useState<Designation[]>([]);
    const [designationsTree, setDesignationsTree] = useState<Designation[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<ViewMode>('table');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [editingDesig, setEditingDesig] = useState<Designation | null>(null);
    const [deletingDesig, setDeletingDesig] = useState<Designation | null>(null);
    const [formData, setFormData] = useState(emptyFormData);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [desigRes, deptRes, treeRes] = await Promise.all([
                designationsApi.getAll(),
                departmentsApi.getAll().catch(() => ({ data: [] })),
                designationsApi.getTree().catch(() => ({ data: [] })),
            ]);
            setDesignations(desigRes.data || []);
            setDepartments(deptRes.data || []);
            setDesignationsTree(treeRes.data || []);
        } catch {
            toast.error('Failed to load designations');
        } finally {
            setLoading(false);
        }
    };

    const handleDepartmentChange = (deptId: string) => {
        let deducedLevel: PositionLevel = 'COMPANY';
        if (deptId) {
            const selectedDept = departments.find((d) => d.id === deptId);
            if (selectedDept?.classification === 'DIVISION') {
                deducedLevel = 'DIVISION';
            } else {
                deducedLevel = 'DEPARTMENT';
            }
        } else {
            deducedLevel = 'COMPANY';
        }

        setFormData((prev) => ({
            ...prev,
            departmentId: deptId,
            level: deducedLevel,
        }));
    };

    const openCreate = () => {
        setEditingDesig(null);
        setFormData(emptyFormData);
        setModalOpen(true);
    };

    const openCreateChild = (parentId: string) => {
        const parent = designations.find((d) => d.id === parentId);
        setEditingDesig(null);
        setFormData({
            ...emptyFormData,
            parentId: parentId,
            departmentId: parent?.departmentId || '',
            level: parent?.level === 'COMPANY' ? 'DIVISION' : 'DEPARTMENT',
        });
        setModalOpen(true);
    };

    const openEdit = (desig: Designation) => {
        setEditingDesig(desig);
        setFormData({
            name: desig.name,
            code: desig.code || '',
            departmentId: desig.departmentId || '',
            parentId: desig.parentId || '',
            level: desig.level || (desig.departmentId ? (desig.department?.classification === 'DIVISION' ? 'DIVISION' : 'DEPARTMENT') : 'COMPANY'),
            description: (desig as any).description || '',
        });
        setModalOpen(true);
    };

    const openEditById = (id: string) => {
        const desig = designations.find((d) => d.id === id);
        if (desig) {
            openEdit(desig);
        }
    };

    const openDelete = (desig: Designation) => {
        setDeletingDesig(desig);
        setDeleteModalOpen(true);
    };

    const handleSave = async () => {
        if (!formData.name.trim()) {
            toast.error('Name is required');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                name: formData.name.trim(),
                code: formData.code.trim() || undefined,
                departmentId: formData.departmentId ? formData.departmentId : undefined,
                parentId: formData.parentId ? formData.parentId : undefined,
                level: formData.level,
                description: formData.description.trim() || undefined,
            };

            if (editingDesig) {
                await designationsApi.update(editingDesig.id, payload);
                toast.success('Designation updated successfully');
            } else {
                await designationsApi.create(payload);
                toast.success('Designation created successfully');
            }

            setModalOpen(false);
            await loadData();
        } catch (error: any) {
            const message = error.response?.data?.message || (editingDesig ? 'Failed to update designation' : 'Failed to create designation');
            toast.error(message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deletingDesig) return;

        setSaving(true);
        try {
            await designationsApi.delete(deletingDesig.id);
            toast.success('Designation deleted successfully');
            setDeleteModalOpen(false);
            setDeletingDesig(null);
            await loadData();
        } catch (error: any) {
            const message = error.response?.data?.message || 'Failed to delete designation';
            toast.error(message);
        } finally {
            setSaving(false);
        }
    };

    const getLevelBadgeVariant = (level?: PositionLevel | string) => {
        switch (level) {
            case 'COMPANY':
                return 'info';
            case 'DIVISION':
                return 'warning';
            case 'DEPARTMENT':
                return 'default';
            default:
                return 'gray';
        }
    };

    const filtered = designations.filter((d) =>
        d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (d.code && d.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (d.department?.name && d.department.name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const activeCount = designations.filter((d) => d.isActive).length;

    // Available parent options: active designations, exclude self when editing
    const parentOptions = designations
        .filter((d) => d.isActive && (!editingDesig || d.id !== editingDesig.id))
        .map((d) => ({
            value: d.id,
            label: d.code ? `${d.name} (${d.code})` : d.name,
        }));

    // Available department options
    const departmentOptions = departments
        .filter((d) => d.isActive)
        .map((d) => ({
            value: d.id,
            label: d.classification ? `${d.name} (${d.classification})` : d.name,
        }));

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-warm-900 flex items-center gap-2">
                        <Briefcase className="w-7 h-7 text-primary-600" />
                        Designations & Positions
                    </h1>
                    <p className="text-warm-600 mt-1">Manage employee job designations and organizational positions</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    {/* View Mode Toggle */}
                    <div className="inline-flex rounded-lg bg-warm-100 p-1 border border-warm-200">
                        <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            className={cn(
                                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all',
                                viewMode === 'table'
                                    ? 'bg-white text-warm-900 shadow-sm'
                                    : 'text-warm-600 hover:text-warm-900',
                            )}
                            data-testid="view-mode-table-btn"
                        >
                            <Table className="w-3.5 h-3.5" />
                            <span>Table View</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('tree')}
                            className={cn(
                                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all',
                                viewMode === 'tree'
                                    ? 'bg-white text-warm-900 shadow-sm'
                                    : 'text-warm-600 hover:text-warm-900',
                            )}
                            data-testid="view-mode-tree-btn"
                        >
                            <GitFork className="w-3.5 h-3.5" />
                            <span>Org Tree View</span>
                        </button>
                    </div>

                    <span className="hidden md:inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200">
                        <Info className="h-3.5 w-3.5" />
                        Master Managed in SSO
                    </span>
                    <Button variant="secondary" onClick={loadData} disabled={loading}>
                        <RefreshCw className={cn('w-4 h-4 mr-2', loading && 'animate-spin')} />
                        Sync / Refresh
                    </Button>
                    <Can permission="positions:create">
                        <Button onClick={openCreate}>
                            <Plus className="w-4 h-4 mr-2" />
                            Add Designation
                        </Button>
                    </Can>
                </div>
            </div>

            {/* SSO Info Notice Banner */}
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 flex items-start gap-3">
                <Info className="h-5 w-5 text-sky-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-sky-800">
                    <p className="font-semibold">Master Jabatan & Posisi dikelola dan disinkronkan dari SSO.</p>
                    <p className="mt-0.5 text-sky-700">
                        Struktur jabatan dan posisi organisasi disinkronkan secara otomatis dari portal SSO terpusat. Seluruh penambahan, pengubahan nama jabatan, pemindahan departemen, maupun relasi atasan-bawahan dilakukan secara terpusat melalui portal SSO.
                    </p>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <Card>
                    <CardContent className="py-4 text-center">
                        <p className="text-2xl font-bold text-warm-900">{designations.length}</p>
                        <p className="text-sm text-warm-500">Total</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="py-4 text-center">
                        <p className="text-2xl font-bold text-emerald-600">{activeCount}</p>
                        <p className="text-sm text-warm-500">Active</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="py-4 text-center">
                        <p className="text-2xl font-bold text-warm-400">{designations.length - activeCount}</p>
                        <p className="text-sm text-warm-500">Inactive</p>
                    </CardContent>
                </Card>
            </div>

            {/* View Mode Content */}
            {loading ? (
                <div className="flex items-center justify-center py-20" data-testid="designations-loading">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
                </div>
            ) : viewMode === 'tree' ? (
                <div className="w-full" data-testid="designations-tree-view">
                    <OrgChartFlow
                        designations={designationsTree.length > 0 ? designationsTree : designations}
                        onEdit={openEditById}
                        onAddChild={openCreateChild}
                        className="h-[680px]"
                    />
                </div>
            ) : (
                <div className="space-y-6" data-testid="designations-table-view">
                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-warm-400" />
                        <input
                            type="text"
                            placeholder="Search designations by name, code, or department..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-warm-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                        />
                    </div>

                    {/* Content Table */}
                    {filtered.length === 0 ? (
                        <Card>
                            <CardContent className="py-16 text-center">
                                <Briefcase className="w-16 h-16 text-warm-300 mx-auto mb-4" />
                                <h3 className="text-lg font-semibold text-warm-900 mb-2">No Designations Found</h3>
                                <p className="text-warm-600 mb-4">
                                    {searchQuery ? 'No designations match your search.' : 'No designations synchronized yet.'}
                                </p>
                                <div className="flex justify-center gap-3">
                                    <Button variant="secondary" onClick={loadData}>
                                        <RefreshCw className="w-4 h-4 mr-2" />
                                        Sync / Refresh
                                    </Button>
                                    <Can permission="positions:create">
                                        <Button onClick={openCreate}>
                                            <Plus className="w-4 h-4 mr-2" />
                                            Add Designation
                                        </Button>
                                    </Can>
                                </div>
                            </CardContent>
                        </Card>
                    ) : (
                        <Card padding="none">
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-warm-200 bg-warm-50">
                                            <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">Code</th>
                                            <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">Name</th>
                                            <th className="text-center px-4 py-3 text-xs font-medium text-warm-500 uppercase">Level</th>
                                            <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">Department</th>
                                            <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">Reports To</th>
                                            <th className="text-center px-4 py-3 text-xs font-medium text-warm-500 uppercase">Source</th>
                                            <th className="text-center px-4 py-3 text-xs font-medium text-warm-500 uppercase">Employees</th>
                                            <th className="text-center px-4 py-3 text-xs font-medium text-warm-500 uppercase">Status</th>
                                            <th className="text-right px-4 py-3 text-xs font-medium text-warm-500 uppercase">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-warm-200">
                                        {filtered.map((d) => (
                                            <tr
                                                key={d.id}
                                                className={cn(
                                                    'hover:bg-warm-50 transition-colors',
                                                    !d.isActive && 'opacity-60'
                                                )}
                                            >
                                                <td className="px-4 py-3 text-sm font-mono text-warm-600">
                                                    {d.code || '-'}
                                                </td>
                                                <td className="px-4 py-3 text-sm font-medium text-warm-900">
                                                    {d.name}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <Badge variant={getLevelBadgeVariant(d.level)}>
                                                        {d.level || 'DEPARTMENT'}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-sm text-warm-600">
                                                    {d.department?.name || '-'}
                                                </td>
                                                <td className="px-4 py-3 text-sm text-warm-600">
                                                    {d.parent?.name || '-'}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    {d.ssoPositionId ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-sky-100 text-sky-800">
                                                            <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                                                            SSO Linked
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-warm-100 text-warm-600">
                                                            Local Only
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-sm text-warm-900 text-center font-medium">
                                                    {d._count?.employees ?? 0}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <Badge variant={d.isActive ? 'success' : 'gray'}>
                                                        {d.isActive ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                                    <Can permission="positions:update">
                                                        <button
                                                            onClick={() => openEdit(d)}
                                                            title="Edit Designation"
                                                            aria-label="Edit Designation"
                                                            className="p-1.5 text-warm-400 hover:text-warm-600 hover:bg-warm-100 rounded-lg transition-colors mr-1"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                    </Can>
                                                    <Can permission="positions:delete">
                                                        <button
                                                            onClick={() => openDelete(d)}
                                                            title="Delete Designation"
                                                            aria-label="Delete Designation"
                                                            className="p-1.5 text-warm-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </Can>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    )}
                </div>
            )}

            {/* Add / Edit Designation Modal */}
            <Modal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editingDesig ? 'Edit Designation' : 'Add Designation'}
                size="lg"
            >
                <div className="space-y-4">
                    <FormGrid cols={2}>
                        <FormRow label="Name" required>
                            <Input
                                placeholder="e.g., Software Engineer"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </FormRow>
                        <FormRow label="Code">
                            <Input
                                placeholder="e.g., SWE"
                                value={formData.code}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                            />
                        </FormRow>
                    </FormGrid>

                    <FormGrid cols={2}>
                        <FormRow label="Department">
                            <Select
                                id="designation-department"
                                aria-label="Department"
                                value={formData.departmentId}
                                onChange={(e) => handleDepartmentChange(e.target.value)}
                                options={departmentOptions}
                                placeholder="None (Company Level)"
                            />
                        </FormRow>
                        <FormRow label="Level">
                            <Select
                                id="designation-level"
                                aria-label="Level"
                                value={formData.level}
                                onChange={(e) => setFormData({ ...formData, level: e.target.value as PositionLevel })}
                                options={LEVEL_OPTIONS}
                            />
                        </FormRow>
                    </FormGrid>

                    <FormRow label="Reports To">
                        <Select
                            id="designation-parent"
                            aria-label="Reports To"
                            value={formData.parentId}
                            onChange={(e) => setFormData({ ...formData, parentId: e.target.value })}
                            options={parentOptions}
                            placeholder="None (Top Level)"
                        />
                    </FormRow>

                    <FormRow label="Description">
                        <Input
                            placeholder="Optional description"
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        />
                    </FormRow>
                </div>

                <ModalFooter>
                    <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleSave}
                        loading={saving}
                        disabled={!formData.name.trim()}
                    >
                        {editingDesig ? 'Update' : 'Create'}
                    </Button>
                </ModalFooter>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                title="Delete Designation"
                size="sm"
            >
                <p className="text-warm-600">
                    Are you sure you want to delete <strong>{deletingDesig?.name}</strong>?
                </p>
                <ModalFooter>
                    <Button variant="secondary" onClick={() => setDeleteModalOpen(false)} disabled={saving}>
                        Cancel
                    </Button>
                    <Button variant="danger" onClick={handleDelete} loading={saving}>
                        Delete
                    </Button>
                </ModalFooter>
            </Modal>
        </div>
    );
}
