'use client';

import { useEffect, useState, useRef } from 'react';
import {
  Card, CardContent,
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableEmptyState, TableLoadingState,
  Badge, Select, Input, Button,
  Modal, ModalFooter
} from '@/components/ui';
import {
  Search, Eye, Edit2, Building2, Users,
  UserCheck, Power, Shield, Mail, MapPin,
  Upload, Globe, Phone, FileText, Settings, Clock, Calendar,
  ExternalLink, Info
} from 'lucide-react';
import { API_URL, companiesApi } from '@/lib/api';
import { Company, CompanyStats, UserRole } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { Can } from '@/components/Can';
import toast from 'react-hot-toast';

type ViewTab = 'overview' | 'profile' | 'hr';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthOptions = MONTHS.map((m, i) => ({ value: String(i + 1), label: `${m} (${i + 1})` }));

const COMPANY_TYPES = [
  { value: '', label: 'Select type...' },
  { value: 'PRIVATE_LIMITED', label: 'Private Limited (Pvt Ltd)' },
  { value: 'PUBLIC_LIMITED', label: 'Public Limited' },
  { value: 'LLP', label: 'Limited Liability Partnership (LLP)' },
  { value: 'OPC', label: 'One Person Company (OPC)' },
  { value: 'PARTNERSHIP', label: 'Partnership' },
  { value: 'SOLE_PROPRIETORSHIP', label: 'Sole Proprietorship' },
  { value: 'TRUST', label: 'Trust / NGO' },
  { value: 'GOVERNMENT', label: 'Government' },
];

const PAYROLL_FREQ = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'BI_WEEKLY', label: 'Bi-Weekly' },
  { value: 'WEEKLY', label: 'Weekly' },
];

const getLogoUrl = (company: { id?: string | null; ssoCompanyId?: string | null; logoUrl?: string | null }) => {
  if (!company.logoUrl) return null;
  if (company.logoUrl.startsWith('http://') || company.logoUrl.startsWith('https://')) {
    return company.logoUrl;
  }
  const companyId = company.id || company.ssoCompanyId;
  if (!companyId) return null;
  return `${API_URL}/companies/${companyId}/logo`;
};

interface HRForm {
  timezone: string;
  currency: string;
  financialYearStartMonth: string;
  leaveYearStartMonth: string;
  workDaysPerWeek: string;
  standardWorkHoursPerDay: string;
  payrollFrequency: string;
  payrollProcessingDay: string;
}

const hrFromCompany = (c: Company): HRForm => ({
  timezone: c.timezone ?? 'Asia/Jakarta',
  currency: c.currency ?? 'IDR',
  financialYearStartMonth: String(c.financialYearStartMonth ?? 1),
  leaveYearStartMonth: String(c.leaveYearStartMonth ?? 1),
  workDaysPerWeek: String(c.workDaysPerWeek ?? 5),
  standardWorkHoursPerDay: String(c.standardWorkHoursPerDay ?? 8),
  payrollFrequency: c.payrollFrequency ?? 'MONTHLY',
  payrollProcessingDay: String(c.payrollProcessingDay ?? 28),
});

export default function CompaniesPage() {
  const { isSuperAdmin, hasPermission } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [stats, setStats] = useState<CompanyStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Modals
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  // View modal tab
  const [viewTab, setViewTab] = useState<ViewTab>('overview');

  // Geofencing
  const [geoEditMode, setGeoEditMode] = useState(false);
  const [geoLat, setGeoLat] = useState('');
  const [geoLon, setGeoLon] = useState('');
  const [geoRadius, setGeoRadius] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');

  // Logo upload
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState('');

  // HR settings edit
  const [hrEditMode, setHrEditMode] = useState(false);
  const [hrForm, setHrForm] = useState<HRForm>(hrFromCompany({} as Company));
  const [hrSaving, setHrSaving] = useState(false);
  const [hrError, setHrError] = useState('');

  const canManageCompanies = isSuperAdmin || hasPermission(['companies:read', 'companies:update', 'admin:read'], 'any');

  useEffect(() => {
    loadCompanies();
    loadStats();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { loadCompanies(); }, 300);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (statusFilter) params.isActive = statusFilter;
      const response = await companiesApi.getAll(params);
      setCompanies(response.data || []);
    } catch {
      setCompanies([]);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await companiesApi.getStats();
      setStats(response.data);
    } catch { /* silent */ }
  };

  const handleViewCompany = async (company: Company) => {
    const targetId = company.id || company.ssoCompanyId;
    if (!targetId) {
      toast.error('Company ID is missing');
      return;
    }
    try {
      const response = await companiesApi.getById(targetId);
      const c: Company = response.data;
      setSelectedCompany(c);
      setViewTab('overview');
      setGeoEditMode(false);
      setGeoLat(c.officeLatitude != null ? String(c.officeLatitude) : '');
      setGeoLon(c.officeLongitude != null ? String(c.officeLongitude) : '');
      setGeoRadius(c.officeRadiusMeters != null ? String(c.officeRadiusMeters) : '');
      setGeoError('');
      setHrEditMode(false);
      setHrForm(hrFromCompany(c));
      setHrError('');
      setLogoError('');
      setIsViewModalOpen(true);
    } catch {
      toast.error('Failed to load company details');
    }
  };

  // ---- Geofencing ----
  const handleSaveGeofencing = async () => {
    const targetId = selectedCompany?.id || selectedCompany?.ssoCompanyId;
    if (!selectedCompany || !targetId) return;
    setGeoLoading(true);
    setGeoError('');
    try {
      const lat = geoLat.trim() ? parseFloat(geoLat) : null;
      const lon = geoLon.trim() ? parseFloat(geoLon) : null;
      const radius = geoRadius.trim() ? parseInt(geoRadius, 10) : null;

      if ((lat !== null && isNaN(lat)) || (lon !== null && isNaN(lon)) || (radius !== null && isNaN(radius))) {
        setGeoError('Please enter valid numeric values.');
        return;
      }
      if ((lat != null || lon != null || radius != null) && (lat == null || lon == null || radius == null)) {
        setGeoError('All three fields must be set together, or leave all empty to disable.');
        return;
      }

      const updated = await companiesApi.update(targetId, {
        officeLatitude: lat, officeLongitude: lon, officeRadiusMeters: radius,
      });
      setSelectedCompany(updated.data);
      setGeoEditMode(false);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setGeoError(err.response?.data?.message || 'Failed to save geofencing settings');
    } finally {
      setGeoLoading(false);
    }
  };

  // ---- Logo ----
  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = selectedCompany?.id || selectedCompany?.ssoCompanyId;
    if (!file || !selectedCompany || !targetId) return;
    setLogoUploading(true);
    setLogoError('');
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const res = await companiesApi.uploadLogo(targetId, formData);
      setSelectedCompany({ ...selectedCompany, logoUrl: res.data.logoUrl });
      loadCompanies();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setLogoError(err.response?.data?.message || 'Logo upload failed. Max 2MB, images only.');
    } finally {
      setLogoUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  // ---- HR Settings ----
  const handleSaveHRSettings = async () => {
    const targetId = selectedCompany?.id || selectedCompany?.ssoCompanyId;
    if (!selectedCompany || !targetId) return;
    setHrSaving(true);
    setHrError('');
    try {
      const payload: Record<string, unknown> = {
        timezone: hrForm.timezone || undefined,
        currency: hrForm.currency || undefined,
        financialYearStartMonth: hrForm.financialYearStartMonth ? parseInt(hrForm.financialYearStartMonth) : undefined,
        leaveYearStartMonth: hrForm.leaveYearStartMonth ? parseInt(hrForm.leaveYearStartMonth) : undefined,
        workDaysPerWeek: hrForm.workDaysPerWeek ? parseInt(hrForm.workDaysPerWeek) : undefined,
        standardWorkHoursPerDay: hrForm.standardWorkHoursPerDay ? parseFloat(hrForm.standardWorkHoursPerDay) : undefined,
        payrollFrequency: hrForm.payrollFrequency || undefined,
        payrollProcessingDay: hrForm.payrollProcessingDay ? parseInt(hrForm.payrollProcessingDay) : undefined,
      };
      const updated = await companiesApi.update(targetId, payload);
      setSelectedCompany(updated.data);
      setHrEditMode(false);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setHrError(err.response?.data?.message || 'Failed to save HR settings');
    } finally {
      setHrSaving(false);
    }
  };

  const formatDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : '-';

  const val = (v?: string | null) => v || <span className="text-warm-400 italic">Not set</span>;

  // Access guard
  if (!canManageCompanies) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md">
          <CardContent className="p-8 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
              <Shield className="h-6 w-6 text-red-600" />
            </div>
            <h2 className="text-xl font-semibold text-warm-900 mb-2">Access Denied</h2>
            <p className="text-warm-500">Only Super Admins can manage companies.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-warm-900">Companies</h1>
          <p className="text-warm-500">Manage organizations in the HRMS system</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200">
            <Info className="h-3.5 w-3.5" />
            Master Managed in SSO
          </span>
        </div>
      </div>

      {/* SSO Info Notice Banner */}
      <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-sky-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-sky-800">
          <p className="font-semibold">Company identities and lifecycle are managed centrally in SSO.</p>
          <p className="mt-0.5 text-sky-700">
            Creation, renaming, deactivation, and deletion of companies must be performed via the SSO admin portal. Local configurations such as Geofencing and HR & Payroll settings can be updated below.
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { icon: <Building2 className="h-5 w-5 text-blue-600" />, bg: 'bg-blue-100', label: 'Total Companies', value: stats.totalCompanies },
            { icon: <Power className="h-5 w-5 text-emerald-600" />, bg: 'bg-emerald-100', label: 'Active Companies', value: stats.activeCompanies },
            { icon: <Users className="h-5 w-5 text-purple-600" />, bg: 'bg-purple-100', label: 'Total Employees', value: stats.totalEmployees },
            { icon: <UserCheck className="h-5 w-5 text-orange-600" />, bg: 'bg-orange-100', label: 'Total Users', value: stats.totalUsers },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 ${s.bg} rounded-lg`}>{s.icon}</div>
                  <div>
                    <p className="text-sm text-warm-500">{s.label}</p>
                    <p className="text-2xl font-bold text-warm-900">{s.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-warm-400" />
              <Input placeholder="Search by company name or code..." value={search}
                onChange={(e) => setSearch(e.target.value)} className="pl-10" />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
              options={[{ value: '', label: 'All Status' }, { value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }]}
              className="w-40" />
          </div>
        </CardContent>
      </Card>

      {/* Companies Table */}
      <Card padding="none">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>SSO Sync</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Employees</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableLoadingState colSpan={8} />
            ) : companies.length === 0 ? (
              <TableEmptyState
                message={search || statusFilter ? 'No companies match your filters' : 'No companies found in SSO sync.'}
                colSpan={8}
              />
            ) : (
              companies.map((company) => {
                const rowKey = company.id || company.ssoCompanyId || company.code;
                return (
                  <TableRow key={rowKey}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {getLogoUrl(company) ? (
                            <img src={getLogoUrl(company)!} alt={company.name} className="object-cover w-full h-full" />
                          ) : (
                            <Building2 className="h-5 w-5 text-primary-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-warm-900 truncate">{company.name}</p>
                          {company.legalName && (
                            <p className="text-xs text-warm-400 truncate">{company.legalName}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-sm bg-warm-100 px-2 py-1 rounded">{company.code}</span>
                    </TableCell>
                    <TableCell>
                      {company.ssoCompanyId ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full ring-1 ring-inset ring-emerald-200">
                          SSO Linked
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-xs text-warm-500 bg-warm-100 px-2 py-0.5 rounded-full">
                          Local Only
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-warm-500">
                        {[company.city, company.state, company.country].filter(Boolean).join(', ') || '—'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-medium">{company.employeeCount || 0}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={company.isActive ? 'success' : 'danger'}>
                        {company.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-warm-500">{formatDate(company.createdAt)}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => handleViewCompany(company)} title="View Details">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* ==================== VIEW COMPANY MODAL ==================== */}
      <Modal isOpen={isViewModalOpen} onClose={() => setIsViewModalOpen(false)} title="Company Details" size="xl">
        {selectedCompany && (
          <>
            {/* Company header */}
            <div className="flex items-start gap-4 pb-4 border-b mb-0">
              <div className="h-16 w-16 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {getLogoUrl(selectedCompany) ? (
                  <img src={getLogoUrl(selectedCompany)!} alt={selectedCompany.name} className="object-cover w-full h-full" />
                ) : (
                  <Building2 className="h-8 w-8 text-primary-600" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-semibold text-warm-900">{selectedCompany.name}</h3>
                  {selectedCompany.ssoCompanyId && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200">
                      SSO Synced
                    </span>
                  )}
                </div>
                {selectedCompany.legalName && (
                  <p className="text-sm text-warm-500">{selectedCompany.legalName}</p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <span className="font-mono text-sm bg-warm-100 px-2 py-1 rounded">{selectedCompany.code}</span>
                  <Badge variant={selectedCompany.isActive ? 'success' : 'danger'}>
                    {selectedCompany.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                  {selectedCompany.currency && (
                    <span className="text-xs bg-warm-100 px-2 py-1 rounded text-warm-600">{selectedCompany.currency}</span>
                  )}
                  {selectedCompany.timezone && (
                    <span className="text-xs bg-warm-100 px-2 py-1 rounded text-warm-600">{selectedCompany.timezone}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="border-b mb-4">
              <div className="flex gap-0 -mb-px">
                {([
                  { id: 'overview', label: 'Overview', icon: <Users className="h-3.5 w-3.5" /> },
                  { id: 'profile', label: 'Profile', icon: <FileText className="h-3.5 w-3.5" /> },
                  { id: 'hr', label: 'HR Settings', icon: <Settings className="h-3.5 w-3.5" /> },
                ] as { id: ViewTab; label: string; icon: React.ReactNode }[]).map((tab) => (
                  <button key={tab.id} onClick={() => setViewTab(tab.id)}
                    className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                      viewTab === tab.id
                        ? 'border-primary-600 text-primary-600'
                        : 'border-transparent text-warm-500 hover:text-warm-700'
                    }`}>
                    {tab.icon}{tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[50vh] overflow-y-auto space-y-5 pr-1">

              {/* ---- TAB: OVERVIEW ---- */}
              {viewTab === 'overview' && (
                <>
                  {/* SSO Status Info */}
                  <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg flex items-center justify-between text-xs text-sky-800">
                    <div className="flex items-center gap-2">
                      <Info className="h-4 w-4 text-sky-600 flex-shrink-0" />
                      <span>SSO Company ID: <code className="font-mono bg-sky-100/70 px-1 py-0.5 rounded">{selectedCompany.ssoCompanyId || 'Not linked'}</code></span>
                    </div>
                    {selectedCompany.ssoCompanyId && (
                      <span className="text-sky-700 font-medium flex items-center gap-1">
                        Managed by SSO <ExternalLink className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  <div>
                    <h4 className="text-sm font-medium text-warm-900 mb-3">Statistics</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { label: 'Total Employees', value: selectedCompany.employeeCount ?? 0 },
                        { label: 'Active Employees', value: selectedCompany.activeEmployeeCount ?? 0, color: 'text-emerald-600' },
                        { label: 'Users', value: selectedCompany.userCount ?? 0 },
                        { label: 'Departments', value: selectedCompany.departmentCount ?? 0 },
                        { label: 'Leave Types', value: selectedCompany.leaveTypeCount ?? 0 },
                        { label: 'OT Rules', value: selectedCompany.otRuleCount ?? 0 },
                      ].map((s) => (
                        <div key={s.label} className="p-3 bg-warm-50 rounded-lg text-center">
                          <p className={`text-2xl font-bold ${s.color ?? 'text-warm-900'}`}>{s.value}</p>
                          <p className="text-xs text-warm-500">{s.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Geofencing */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-medium text-warm-900 flex items-center gap-2">
                        <MapPin className="h-4 w-4" /> Geofencing Settings
                      </h4>
                      {!geoEditMode && (
                        <Can permission="companies:update">
                          <Button variant="secondary" size="sm" onClick={() => setGeoEditMode(true)}>
                            <Edit2 className="h-3 w-3 mr-1" /> Edit
                          </Button>
                        </Can>
                      )}
                    </div>
                    {geoEditMode ? (
                      <div className="space-y-3">
                        {geoError && <p className="text-xs text-red-600">{geoError}</p>}
                        <p className="text-xs text-warm-500">Leave all empty to disable geofencing.</p>
                        <div className="grid grid-cols-3 gap-3">
                          {[
                            { label: 'Latitude', val: geoLat, set: setGeoLat, ph: '28.6139' },
                            { label: 'Longitude', val: geoLon, set: setGeoLon, ph: '77.2090' },
                            { label: 'Radius (m)', val: geoRadius, set: setGeoRadius, ph: '200' },
                          ].map((f) => (
                            <div key={f.label}>
                              <label className="block text-xs font-medium text-warm-700 mb-1">{f.label}</label>
                              <input type="number" step="any" placeholder={f.ph} value={f.val}
                                onChange={(e) => f.set(e.target.value)}
                                className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <Can permission="companies:update">
                            <Button size="sm" onClick={handleSaveGeofencing} disabled={geoLoading}>
                              {geoLoading ? 'Saving...' : 'Save'}
                            </Button>
                          </Can>
                          <Button variant="secondary" size="sm" onClick={() => {
                            setGeoEditMode(false);
                            setGeoError('');
                            setGeoLat(selectedCompany.officeLatitude != null ? String(selectedCompany.officeLatitude) : '');
                            setGeoLon(selectedCompany.officeLongitude != null ? String(selectedCompany.officeLongitude) : '');
                            setGeoRadius(selectedCompany.officeRadiusMeters != null ? String(selectedCompany.officeRadiusMeters) : '');
                          }}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-4">
                        {[
                          { label: 'Latitude', value: selectedCompany.officeLatitude },
                          { label: 'Longitude', value: selectedCompany.officeLongitude },
                          { label: 'Radius', value: selectedCompany.officeRadiusMeters != null ? `${selectedCompany.officeRadiusMeters}m` : null },
                        ].map((f) => (
                          <div key={f.label} className="p-3 bg-warm-50 rounded-lg">
                            <p className="text-xs text-warm-500">{f.label}</p>
                            <p className="text-sm font-medium">
                              {f.value != null ? f.value : <span className="text-warm-400">Disabled</span>}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Timeline */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-warm-50 rounded-lg">
                      <p className="text-xs text-warm-500">Created</p>
                      <p className="text-sm font-medium">{formatDate(selectedCompany.createdAt)}</p>
                    </div>
                    <div className="p-3 bg-warm-50 rounded-lg">
                      <p className="text-xs text-warm-500">Last Updated</p>
                      <p className="text-sm font-medium">{formatDate(selectedCompany.updatedAt)}</p>
                    </div>
                  </div>
                </>
              )}

              {/* ---- TAB: PROFILE ---- */}
              {viewTab === 'profile' && (
                <>
                  {/* Read-Only Notice */}
                  <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg flex items-start gap-2 text-xs text-sky-800">
                    <Info className="h-4 w-4 text-sky-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Company master identity is managed in SSO.</p>
                      <p className="mt-0.5 text-sky-700">Display name, legal name, tax identifiers, and contact details are read-only in HRMS. To update these details, please use the SSO Management portal.</p>
                    </div>
                  </div>

                  {/* Logo */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-medium text-warm-900 flex items-center gap-2">
                        <Building2 className="h-4 w-4" /> Company Logo
                      </h4>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="h-20 w-20 rounded-lg border-2 border-dashed border-warm-300 flex items-center justify-center overflow-hidden bg-warm-50">
                        {getLogoUrl(selectedCompany) ? (
                          <img src={getLogoUrl(selectedCompany)!} alt="Logo" className="object-contain w-full h-full" />
                        ) : (
                          <Building2 className="h-8 w-8 text-warm-300" />
                        )}
                      </div>
                      <div>
                        <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                          onChange={handleLogoFileChange} />
                        <Can permission="companies:update">
                          <Button variant="secondary" size="sm" onClick={() => logoInputRef.current?.click()} disabled={logoUploading}>
                            <Upload className="h-3.5 w-3.5 mr-1.5" />
                            {logoUploading ? 'Uploading...' : 'Upload Logo'}
                          </Button>
                        </Can>
                        <p className="text-xs text-warm-500 mt-1">PNG, JPG, WebP · Max 2MB</p>
                        {logoError && <p className="text-xs text-red-600 mt-1">{logoError}</p>}
                      </div>
                    </div>
                  </div>

                  {/* Basic Info (Read-Only) */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-medium text-warm-900 flex items-center gap-2">
                        <FileText className="h-4 w-4" /> Basic Information (Read-Only)
                      </h4>
                    </div>

                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: 'Display Name', value: selectedCompany.name },
                          { label: 'Legal Name', value: selectedCompany.legalName },
                          { label: 'Industry', value: selectedCompany.industry },
                          { label: 'Company Type', value: COMPANY_TYPES.find(t => t.value === selectedCompany.companyType)?.label ?? selectedCompany.companyType },
                        ].map((f) => (
                          <div key={f.label} className="p-3 bg-warm-50 rounded-lg">
                            <p className="text-xs text-warm-500">{f.label}</p>
                            <p className="text-sm font-medium">{val(f.value)}</p>
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { label: 'Website', icon: <Globe className="h-3.5 w-3.5" />, value: selectedCompany.website },
                          { label: 'Phone', icon: <Phone className="h-3.5 w-3.5" />, value: selectedCompany.phone },
                          { label: 'Email', icon: <Mail className="h-3.5 w-3.5" />, value: selectedCompany.email },
                        ].map((f) => (
                          <div key={f.label} className="p-3 bg-warm-50 rounded-lg">
                            <p className="text-xs text-warm-500 flex items-center gap-1">{f.icon}{f.label}</p>
                            <p className="text-sm font-medium truncate">{val(f.value)}</p>
                          </div>
                        ))}
                      </div>
                      {selectedCompany.description && (
                        <div className="p-3 bg-warm-50 rounded-lg">
                          <p className="text-xs text-warm-500 mb-1">Description</p>
                          <p className="text-sm">{selectedCompany.description}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-semibold text-warm-600 uppercase tracking-wide mb-2">Address</p>
                        <div className="p-3 bg-warm-50 rounded-lg whitespace-pre-line text-sm">
                          {[selectedCompany.addressLine1, selectedCompany.addressLine2,
                            [selectedCompany.city, selectedCompany.state, selectedCompany.pinCode].filter(Boolean).join(', '),
                            selectedCompany.country].filter(Boolean).join('\n') || <span className="text-warm-400 italic">Not set</span>}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-warm-600 uppercase tracking-wide mb-2">Legal / Tax Identifiers</p>
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { label: 'PAN', value: selectedCompany.pan },
                            { label: 'GSTIN', value: selectedCompany.gstin },
                            { label: 'TAN', value: selectedCompany.tan },
                            { label: 'CIN', value: selectedCompany.cin },
                            { label: 'PF Reg. No.', value: selectedCompany.pfRegistrationNumber },
                            { label: 'ESI Reg. No.', value: selectedCompany.esiRegistrationNumber },
                          ].map((f) => (
                            <div key={f.label} className="p-3 bg-warm-50 rounded-lg">
                              <p className="text-xs text-warm-500">{f.label}</p>
                              <p className="text-sm font-mono font-medium">{val(f.value)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* ---- TAB: HR SETTINGS ---- */}
              {viewTab === 'hr' && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-medium text-warm-900 flex items-center gap-2">
                      <Settings className="h-4 w-4" /> HR & Payroll Configuration
                    </h4>
                    {!hrEditMode && (
                      <Can permission="companies:update">
                        <Button variant="secondary" size="sm" onClick={() => setHrEditMode(true)}>
                          <Edit2 className="h-3 w-3 mr-1" /> Edit
                        </Button>
                      </Can>
                    )}
                  </div>

                  {hrError && <p className="text-xs text-red-600 mb-3">{hrError}</p>}

                  {hrEditMode ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Timezone</label>
                          <input value={hrForm.timezone} onChange={(e) => setHrForm(p => ({ ...p, timezone: e.target.value }))}
                            placeholder="Asia/Jakarta"
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Currency (ISO 4217)</label>
                          <input value={hrForm.currency} onChange={(e) => setHrForm(p => ({ ...p, currency: e.target.value.toUpperCase() }))}
                            placeholder="IDR" maxLength={3}
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Financial Year Start</label>
                          <Select value={hrForm.financialYearStartMonth} onChange={(e) => setHrForm(p => ({ ...p, financialYearStartMonth: e.target.value }))}
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                            {monthOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                          </Select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Leave Year Start</label>
                          <Select value={hrForm.leaveYearStartMonth} onChange={(e) => setHrForm(p => ({ ...p, leaveYearStartMonth: e.target.value }))}
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                            {monthOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                          </Select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Work Days / Week</label>
                          <input type="number" min={1} max={7} value={hrForm.workDaysPerWeek}
                            onChange={(e) => setHrForm(p => ({ ...p, workDaysPerWeek: e.target.value }))}
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Standard Hours / Day</label>
                          <input type="number" min={1} max={24} step="0.5" value={hrForm.standardWorkHoursPerDay}
                            onChange={(e) => setHrForm(p => ({ ...p, standardWorkHoursPerDay: e.target.value }))}
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Payroll Frequency</label>
                          <Select value={hrForm.payrollFrequency} onChange={(e) => setHrForm(p => ({ ...p, payrollFrequency: e.target.value }))}
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                            {PAYROLL_FREQ.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                          </Select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-warm-700 mb-1">Payroll Processing Day</label>
                          <input type="number" min={1} max={31} value={hrForm.payrollProcessingDay}
                            onChange={(e) => setHrForm(p => ({ ...p, payrollProcessingDay: e.target.value }))}
                            className="w-full border border-warm-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                          <p className="text-xs text-warm-400 mt-0.5">Day of month payroll is processed</p>
                        </div>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <Can permission="companies:update">
                          <Button size="sm" onClick={handleSaveHRSettings} disabled={hrSaving}>
                            {hrSaving ? 'Saving...' : 'Save HR Settings'}
                          </Button>
                        </Can>
                        <Button variant="secondary" size="sm" onClick={() => { setHrEditMode(false); setHrError(''); }}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: 'Timezone', icon: <Clock className="h-3.5 w-3.5" />, value: selectedCompany.timezone },
                          { label: 'Currency', icon: null, value: selectedCompany.currency },
                          { label: 'Financial Year Start', icon: <Calendar className="h-3.5 w-3.5" />, value: selectedCompany.financialYearStartMonth ? MONTHS[(selectedCompany.financialYearStartMonth ?? 4) - 1] : null },
                          { label: 'Leave Year Start', icon: <Calendar className="h-3.5 w-3.5" />, value: selectedCompany.leaveYearStartMonth ? MONTHS[(selectedCompany.leaveYearStartMonth ?? 4) - 1] : null },
                          { label: 'Work Days / Week', icon: null, value: selectedCompany.workDaysPerWeek != null ? `${selectedCompany.workDaysPerWeek} days` : null },
                          { label: 'Standard Hours / Day', icon: null, value: selectedCompany.standardWorkHoursPerDay != null ? `${selectedCompany.standardWorkHoursPerDay} hrs` : null },
                          { label: 'Payroll Frequency', icon: null, value: PAYROLL_FREQ.find(f => f.value === selectedCompany.payrollFrequency)?.label ?? selectedCompany.payrollFrequency },
                          { label: 'Payroll Processing Day', icon: null, value: selectedCompany.payrollProcessingDay != null ? `Day ${selectedCompany.payrollProcessingDay}` : null },
                        ].map((f) => (
                          <div key={f.label} className="p-3 bg-warm-50 rounded-lg">
                            <p className="text-xs text-warm-500 flex items-center gap-1">{f.icon}{f.label}</p>
                            <p className="text-sm font-medium">{val(f.value)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <ModalFooter>
              <Button variant="secondary" onClick={() => setIsViewModalOpen(false)}>Close</Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}
