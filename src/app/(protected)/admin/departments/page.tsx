'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal, ModalFooter } from '@/components/ui/Modal';
import { FormRow, FormGrid } from '@/components/ui/FormRow';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { departmentsApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Can } from '@/components/Can';
import { RefreshCw, Building2, Search, Info, Plus, Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Department } from '@/types';

const CLASSIFICATION_OPTIONS = [
    { value: 'DEPARTMENT', label: 'Department' },
    { value: 'DIVISION', label: 'Division' },
];

const emptyFormData = {
    name: '',
    code: '',
    classification: 'DEPARTMENT',
    parentId: '',
    description: '',
};

export default function DepartmentsAdminPage() {
    const [departments, setDepartments] = useState<Department[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [editingDept, setEditingDept] = useState<Department | null>(null);
    const [deletingDept, setDeletingDept] = useState<Department | null>(null);
    const [formData, setFormData] = useState(emptyFormData);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const res = await departmentsApi.getAll();
            setDepartments(res.data || []);
        } catch {
            toast.error('Failed to load departments');
        } finally {
            setLoading(false);
        }
    };

    const openCreate = () => {
        setEditingDept(null);
        setFormData(emptyFormData);
        setModalOpen(true);
    };

    const openEdit = (dept: Department) => {
        setEditingDept(dept);
        setFormData({
            name: dept.name,
            code: dept.code,
            classification: dept.classification || 'DEPARTMENT',
            parentId: dept.parentId || '',
            description: dept.description || '',
        });
        setModalOpen(true);
    };

    const openDelete = (dept: Department) => {
        setDeletingDept(dept);
        setDeleteModalOpen(true);
    };

    const handleSave = async () => {
        if (!formData.name.trim() || !formData.code.trim()) {
            toast.error('Name and Code are required');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                name: formData.name.trim(),
                code: formData.code.trim(),
                classification: formData.classification,
                parentId: formData.parentId ? formData.parentId : undefined,
                description: formData.description.trim() || undefined,
            };

            if (editingDept) {
                await departmentsApi.update(editingDept.id, payload);
                toast.success('Department updated successfully');
            } else {
                await departmentsApi.create(payload);
                toast.success('Department created successfully');
            }

            setModalOpen(false);
            await loadData();
        } catch (error: any) {
            const message = error.response?.data?.message || (editingDept ? 'Failed to update department' : 'Failed to create department');
            toast.error(message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deletingDept) return;

        setSaving(true);
        try {
            await departmentsApi.delete(deletingDept.id);
            toast.success('Department deleted successfully');
            setDeleteModalOpen(false);
            setDeletingDept(null);
            await loadData();
        } catch (error: any) {
            const message = error.response?.data?.message || 'Failed to delete department';
            toast.error(message);
        } finally {
            setSaving(false);
        }
    };

    const filtered = departments.filter((d) =>
        d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.code.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const activeCount = departments.filter((d) => d.isActive).length;

    // Available parent options: active departments, exclude self when editing
    const parentOptions = departments
        .filter((d) => d.isActive && (!editingDept || d.id !== editingDept.id))
        .map((d) => ({
            value: d.id,
            label: `${d.name} (${d.code})`,
        }));

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-warm-900 flex items-center gap-2">
                        <Building2 className="w-7 h-7 text-primary-600" />
                        Departments
                    </h1>
                    <p className="text-warm-600 mt-1">Manage organizational departments</p>
                </div>
                <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200">
                        <Info className="h-3.5 w-3.5" />
                        Master Managed in SSO
                    </span>
                    <Button variant="secondary" onClick={loadData} disabled={loading}>
                        <RefreshCw className={cn('w-4 h-4 mr-2', loading && 'animate-spin')} />
                        Sync / Refresh
                    </Button>
                    <Can permission="departments:create">
                        <Button onClick={openCreate}>
                            <Plus className="w-4 h-4 mr-2" />
                            Add Department
                        </Button>
                    </Can>
                </div>
            </div>

            {/* SSO Info Notice Banner */}
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 flex items-start gap-3">
                <Info className="h-5 w-5 text-sky-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-sky-800">
                    <p className="font-semibold">Department structure is managed and synchronized from SSO.</p>
                    <p className="mt-0.5 text-sky-700">
                        Struktur departemen disinkronkan secara otomatis dari portal SSO terpusat. Seluruh penambahan, pengubahan nama, maupun penghapusan struktur organisasi dilakukan secara terpusat melalui portal SSO.
                    </p>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <Card>
                    <CardContent className="py-4 text-center">
                        <p className="text-2xl font-bold text-warm-900">{departments.length}</p>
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
                        <p className="text-2xl font-bold text-warm-400">{departments.length - activeCount}</p>
                        <p className="text-sm text-warm-500">Inactive</p>
                    </CardContent>
                </Card>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-warm-400" />
                <input
                    type="text"
                    placeholder="Search departments..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-warm-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
            </div>

            {/* Content Table */}
            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
                </div>
            ) : filtered.length === 0 ? (
                <Card>
                    <CardContent className="py-16 text-center">
                        <Building2 className="w-16 h-16 text-warm-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-warm-900 mb-2">No Departments Found</h3>
                        <p className="text-warm-600 mb-4">
                            {searchQuery ? 'No departments match your search.' : 'No departments synchronized from SSO yet.'}
                        </p>
                        <div className="flex justify-center gap-3">
                            <Button variant="secondary" onClick={loadData}>
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Sync / Refresh
                            </Button>
                            <Can permission="departments:create">
                                <Button onClick={openCreate}>
                                    <Plus className="w-4 h-4 mr-2" />
                                    Add Department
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
                                    <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">Name</th>
                                    <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">Code</th>
                                    <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">SSO Sync</th>
                                    <th className="text-left px-4 py-3 text-xs font-medium text-warm-500 uppercase">Parent</th>
                                    <th className="text-center px-4 py-3 text-xs font-medium text-warm-500 uppercase">Employees</th>
                                    <th className="text-center px-4 py-3 text-xs font-medium text-warm-500 uppercase">Status</th>
                                    <th className="text-right px-4 py-3 text-xs font-medium text-warm-500 uppercase">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-warm-200">
                                {filtered.map((dept) => (
                                    <tr key={dept.id} className={cn('hover:bg-warm-50 transition-colors', !dept.isActive && 'opacity-60')}>
                                        <td className="px-4 py-3 text-sm font-medium text-warm-900">
                                            <div>
                                                <span>{dept.name}</span>
                                                {dept.description && (
                                                    <p className="text-xs text-warm-500 font-normal mt-0.5">{dept.description}</p>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-sm text-warm-500 font-mono">{dept.code}</td>
                                        <td className="px-4 py-3 text-sm">
                                            {dept.ssoDepartmentId ? (
                                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full ring-1 ring-inset ring-emerald-200">
                                                    SSO Linked
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center text-xs text-warm-500 bg-warm-100 px-2 py-0.5 rounded-full">
                                                    Local Only
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-warm-600">{dept.parent?.name || '—'}</td>
                                        <td className="px-4 py-3 text-sm text-warm-900 text-center">
                                            {(dept as Department & { _count?: { employees: number } })._count?.employees ?? 0}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <Badge variant={dept.isActive ? 'success' : 'gray'}>
                                                {dept.isActive ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <Can permission="departments:update">
                                                <button
                                                    onClick={() => openEdit(dept)}
                                                    title="Edit Department"
                                                    aria-label="Edit Department"
                                                    className="p-1.5 text-warm-400 hover:text-warm-600 hover:bg-warm-100 rounded-lg transition-colors mr-1"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                            </Can>
                                            <Can permission="departments:delete">
                                                <button
                                                    onClick={() => openDelete(dept)}
                                                    title="Delete Department"
                                                    aria-label="Delete Department"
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

            {/* Add / Edit Department Modal */}
            <Modal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editingDept ? 'Edit Department' : 'Add Department'}
                size="lg"
            >
                <div className="space-y-4">
                    <FormGrid cols={2}>
                        <FormRow label="Name" required>
                            <Input
                                placeholder="e.g., Human Resources"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </FormRow>
                        <FormRow label="Code" required>
                            <Input
                                placeholder="e.g., HR"
                                value={formData.code}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                            />
                        </FormRow>
                    </FormGrid>

                    <FormGrid cols={2}>
                        <FormRow label="Classification">
                            <Select
                                value={formData.classification}
                                onChange={(e) => setFormData({ ...formData, classification: e.target.value })}
                                options={CLASSIFICATION_OPTIONS}
                            />
                        </FormRow>
                        <FormRow label="Parent Department">
                            <Select
                                value={formData.parentId}
                                onChange={(e) => setFormData({ ...formData, parentId: e.target.value })}
                                options={parentOptions}
                                placeholder="None (Top Level)"
                            />
                        </FormRow>
                    </FormGrid>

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
                        disabled={!formData.name.trim() || !formData.code.trim()}
                    >
                        {editingDept ? 'Update' : 'Create'}
                    </Button>
                </ModalFooter>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                title="Delete Department"
                size="sm"
            >
                <p className="text-warm-600">
                    Are you sure you want to delete <strong>{deletingDept?.name}</strong>?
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
