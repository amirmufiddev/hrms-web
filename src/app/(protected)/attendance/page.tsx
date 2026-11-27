'use client';

import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  Card, CardHeader, CardTitle, CardContent,
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableEmptyState, TableLoadingState,
  Badge, getStatusBadgeVariant, Select, Button
} from '@/components/ui';
import { ChevronLeft, ChevronRight, Download, LogIn, LogOut, Clock, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, attendanceApi, departmentsApi } from '@/lib/api';
import { downloadBlob, filenameFromContentDisposition } from '@/lib/download-blob';
import { CameraModal } from '@/components/attendance/CameraModal';
import { formatDate, formatTime, formatMinutesToHoursMinutes, formatDateForApi, getMonthYear, getDaysInMonth } from '@/lib/date-utils';
import { AttendanceRecord, Department } from '@/types';
import { loadEmployeeAutocompleteOptions, employeeAutocompleteAsyncLoad } from '@/lib/employee-autocomplete';

export default function AttendancePage() {
  const { isManager, isAdmin, hasPermission, user } = useAuth();
  const canViewTeamAttendance = hasPermission(['attendance:read', 'attendance:approve'], 'any') || isManager || isAdmin;
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [viewMode, setViewMode] = useState<'personal' | 'team'>('personal');
  
  // Filters for team view
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const employeeAsyncLoad = useMemo(
    () => ({
      debounceMs: employeeAutocompleteAsyncLoad.debounceMs,
      load: (params: Parameters<typeof loadEmployeeAutocompleteOptions>[0]) =>
        loadEmployeeAutocompleteOptions(
          params,
          selectedDepartment ? { departmentId: selectedDepartment } : undefined,
        ),
    }),
    [selectedDepartment],
  );
  const [punchJobs, setPunchJobs] = useState<{
    pending: number;
    failed: number;
    rows: Array<{
      id: string;
      nik: string;
      punchedAt: string;
      deviceCode: string;
      attempts: number;
      lastError: string | null;
    }>;
  } | null>(null);
  const [devicePulls, setDevicePulls] = useState<
    Array<{ id: string; code: string; lastPulledAt: string | null; lastPullError: string | null }>
  >([]);

  // Clock in/out state
  const [clockedIn, setClockedIn] = useState(false);
  const [canClockIn, setCanClockIn] = useState(false);
  const [canClockOut, setCanClockOut] = useState(false);
  const [clockingIn, setClockingIn] = useState(false);
  const [clockingOut, setClockingOut] = useState(false);

  // Geofence boundaries
  const [geofence, setGeofence] = useState<{
    officeLatitude: number | null;
    officeLongitude: number | null;
    officeRadiusMeters: number | null;
  }>({ officeLatitude: null, officeLongitude: null, officeRadiusMeters: null });

  // Camera modal states
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraTitle, setCameraTitle] = useState('');
  const [cameraAction, setCameraAction] = useState<'in' | 'out'>('in');
  const [capturedLocation, setCapturedLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadAttendance();
    loadTodayStatus();
  }, [currentMonth, viewMode, selectedEmployee, selectedDepartment]);

  useEffect(() => {
    if (canViewTeamAttendance && viewMode === 'team') {
      loadFilters();
      void loadPunchJobs();
      void loadDevicePulls();
    }
  }, [canViewTeamAttendance, viewMode]);

  const loadDevicePulls = async () => {
    try {
      const response = await attendanceApi.getDevicePulls();
      setDevicePulls(response.data.devices ?? []);
    } catch {
      setDevicePulls([]);
    }
  };

  const loadPunchJobs = async () => {
    try {
      const response = await attendanceApi.getPunchJobs();
      setPunchJobs(response.data);
    } catch {
      setPunchJobs(null);
    }
  };

  const retryPunchJob = async (id: string) => {
    try {
      await attendanceApi.retryPunchJob(id);
      toast.success('Tap dijadwalkan ulang');
      await loadPunchJobs();
      await loadAttendance();
    } catch {
      toast.error('Gagal mengulang tap');
    }
  };

  const loadTodayStatus = async () => {
    try {
      const response = await attendanceApi.getTodayStatus();
      const data = response.data;
      const isClockedIn = data.clockedIn || false;
      const hasClockInTime = !!data.clockInTime;
      const hasClockOutTime = !!data.clockOutTime;
      setClockedIn(isClockedIn);
      setCanClockIn(data.canClockIn ?? (!hasClockInTime || (!isClockedIn && hasClockOutTime)));
      setCanClockOut(data.canClockOut ?? isClockedIn);
      setGeofence({
        officeLatitude: data.officeLatitude,
        officeLongitude: data.officeLongitude,
        officeRadiusMeters: data.officeRadiusMeters,
      });
    } catch {
      // If no attendance today, user can clock in
      setCanClockIn(true);
      setCanClockOut(false);
      setClockedIn(false);
    }
  };

  const getLocation = (): Promise<{ latitude: number; longitude: number }> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by your browser'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(new Error('Location permission denied. Please allow location access to record attendance.'));
          } else if (err.code === err.TIMEOUT) {
            reject(new Error('Location request timed out. Please try again in an open area.'));
          } else {
            reject(new Error('Unable to retrieve your location. Please check your device GPS settings.'));
          }
        },
        { timeout: 10000, maximumAge: 0 },
      );
    });

  const calculateDistanceMeters = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number => {
    const R = 6371000; // Earth radius in metres
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const handleClockIn = async () => {
    try {
      setClockingIn(true);
      const loc = await getLocation();

      // Check geofence
      if (
        geofence.officeLatitude != null &&
        geofence.officeLongitude != null &&
        geofence.officeRadiusMeters != null
      ) {
        const distance = calculateDistanceMeters(
          loc.latitude,
          loc.longitude,
          geofence.officeLatitude,
          geofence.officeLongitude
        );
        if (distance > geofence.officeRadiusMeters) {
          toast.error(
            `You are ${Math.round(distance)}m from the office. Must be within ${geofence.officeRadiusMeters}m to clock in.`
          );
          setClockingIn(false);
          return;
        }
      }

      setCapturedLocation(loc);
      setCameraAction('in');
      setCameraTitle('Face Verification - Clock In');
      setCameraOpen(true);
    } catch (error: any) {
      toast.error(error.message || 'Failed to check location');
    } finally {
      setClockingIn(false);
    }
  };

  const handleClockOut = async () => {
    try {
      setClockingOut(true);
      const loc = await getLocation();

      // Check geofence
      if (
        geofence.officeLatitude != null &&
        geofence.officeLongitude != null &&
        geofence.officeRadiusMeters != null
      ) {
        const distance = calculateDistanceMeters(
          loc.latitude,
          loc.longitude,
          geofence.officeLatitude,
          geofence.officeLongitude
        );
        if (distance > geofence.officeRadiusMeters) {
          toast.error(
            `You are ${Math.round(distance)}m from the office. Must be within ${geofence.officeRadiusMeters}m to clock out.`
          );
          setClockingOut(false);
          return;
        }
      }

      setCapturedLocation(loc);
      setCameraAction('out');
      setCameraTitle('Face Verification - Clock Out');
      setCameraOpen(true);
    } catch (error: any) {
      toast.error(error.message || 'Failed to check location');
    } finally {
      setClockingOut(false);
    }
  };

  const handlePhotoCaptured = async (base64Photo: string) => {
    if (!capturedLocation) return;

    const isClockIn = cameraAction === 'in';
    if (isClockIn) setClockingIn(true);
    else setClockingOut(true);

    try {
      if (isClockIn) {
        await attendanceApi.clockIn(capturedLocation.latitude, capturedLocation.longitude, base64Photo);
        toast.success('Clocked in successfully!');
      } else {
        await attendanceApi.clockOut(capturedLocation.latitude, capturedLocation.longitude, base64Photo);
        toast.success('Clocked out successfully!');
      }
      setCameraOpen(false);
      await loadTodayStatus();
      await loadAttendance();
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Failed to submit attendance';
      toast.error(message);
    } finally {
      setClockingIn(false);
      setClockingOut(false);
    }
  };

  const loadFilters = async () => {
    try {
      const deptData = await departmentsApi.getAll();
      setDepartments(deptData.data || []);
    } catch (error) {
      console.error('Failed to load filters:', error);
    }
  };

  const loadAttendance = async () => {
    try {
      setLoading(true);
      const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
      const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
      
      const params: Record<string, string> = {
        from: formatDateForApi(startOfMonth),
        to: formatDateForApi(endOfMonth),
      };

      let endpoint = '/attendance/me';
      
      if (viewMode === 'team' && canViewTeamAttendance) {
        endpoint = '/attendance';
        if (selectedEmployee) params.employeeId = selectedEmployee;
        if (selectedDepartment) params.departmentId = selectedDepartment;
      }

      const response = await api.get<AttendanceRecord[] | { data: AttendanceRecord[] }>(endpoint, { params });
      const data = response.data;
      setRecords(Array.isArray(data) ? data : data.data || []);
    } catch (error) {
      console.error('Failed to load attendance:', error);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const goToPreviousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const goToCurrentMonth = () => {
    setCurrentMonth(new Date());
  };

  const downloadExcelReport = async () => {
    try {
      setExporting(true);
      const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
      const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
      const from = formatDateForApi(startOfMonth);
      const to = formatDateForApi(endOfMonth);

      const payload: Record<string, unknown> = {
        from,
        to,
        format: 'xlsx',
      };

      if (viewMode === 'team' && canViewTeamAttendance) {
        if (selectedEmployee) payload.employeeId = selectedEmployee;
        if (selectedDepartment) payload.departmentId = selectedDepartment;
      } else if (user?.employeeId) {
        payload.employeeId = user.employeeId;
      }

      const response = await attendanceApi.exportReport(payload);
      const filename = filenameFromContentDisposition(
        response.headers['content-disposition'],
        `attendance_report_${from}_to_${to}.xlsx`,
      );
      downloadBlob(response.data, filename);
      toast.success('Excel report downloaded');
    } catch {
      toast.error('Failed to download Excel report');
    } finally {
      setExporting(false);
    }
  };

  // Generate calendar data
  const generateCalendarData = () => {
    const daysInMonth = getDaysInMonth(currentMonth);
    const calendarDays = [];
    
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      const dateStr = formatDateForApi(date);
      const record = records.find(r => r.date.split('T')[0] === dateStr);
      
      calendarDays.push({
        date,
        dateStr,
        record,
        isWeekend: date.getDay() === 0 || date.getDay() === 6,
        isToday: date.toDateString() === new Date().toDateString(),
      });
    }
    
    return calendarDays;
  };

  const calendarData = generateCalendarData();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-warm-900">Attendance</h1>
          <p className="text-warm-500">View and track attendance records</p>
        </div>
        
        {/* View Toggle for Managers */}
        {canViewTeamAttendance && (
          <div className="flex gap-2">
            <Button
              variant={viewMode === 'personal' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('personal')}
            >
              My Attendance
            </Button>
            <Button
              variant={viewMode === 'team' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('team')}
            >
              Team Attendance
            </Button>
          </div>
        )}
      </div>

      {/* Clock In/Out Card */}
      {viewMode === 'personal' && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-primary-600" />
                <div>
                  <p className="font-medium text-warm-900">Today&apos;s Attendance</p>
                  <p className="text-sm text-warm-500">
                    {clockedIn ? 'You are currently clocked in' : canClockIn ? 'You have not clocked in yet' : 'Shift complete for today'}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                {canClockIn && (
                  <Button onClick={handleClockIn} loading={clockingIn} className="flex items-center gap-2">
                    <LogIn className="h-4 w-4" />
                    Clock In
                  </Button>
                )}
                {canClockOut && (
                  <Button onClick={handleClockOut} loading={clockingOut} variant="secondary" className="flex items-center gap-2">
                    <LogOut className="h-4 w-4" />
                    Clock Out
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Month Navigation */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <button
              onClick={goToPreviousMonth}
              className="p-2 rounded-md hover:bg-warm-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-semibold">{getMonthYear(currentMonth)}</h2>
              <Button variant="secondary" size="sm" onClick={goToCurrentMonth}>
                Today
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={exporting}
                onClick={() => void downloadExcelReport()}
              >
                <Download className="h-4 w-4 mr-2" />
                Excel
              </Button>
            </div>
            
            <button
              onClick={goToNextMonth}
              className="p-2 rounded-md hover:bg-warm-100"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </CardContent>
      </Card>

      {viewMode === 'team' && canViewTeamAttendance && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tarikan log mesin</CardTitle>
          </CardHeader>
          <CardContent>
            {devicePulls.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada mesin aktif.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mesin</TableHead>
                    <TableHead>Tarikan terakhir</TableHead>
                    <TableHead>Kesalahan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {devicePulls.map((device) => (
                    <TableRow key={device.id}>
                      <TableCell>{device.code}</TableCell>
                      <TableCell>
                        {device.lastPulledAt
                          ? `${formatDate(device.lastPulledAt)} ${formatTime(device.lastPulledAt)}`
                          : '-'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">{device.lastPullError ?? '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {viewMode === 'team' && canViewTeamAttendance && punchJobs && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Antrean tap mesin</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-6 text-sm">
              <span>Menunggu: <strong>{punchJobs.pending}</strong></span>
              <span>Gagal: <strong>{punchJobs.failed}</strong></span>
            </div>
            {punchJobs.rows.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>NIK</TableHead>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Mesin</TableHead>
                    <TableHead>Alasan</TableHead>
                    <TableHead>Percobaan</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {punchJobs.rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.nik}</TableCell>
                      <TableCell>{formatDate(row.punchedAt)} {formatTime(row.punchedAt)}</TableCell>
                      <TableCell>{row.deviceCode}</TableCell>
                      <TableCell className="text-xs text-slate-600">{row.lastError ?? '-'}</TableCell>
                      <TableCell>{row.attempts}</TableCell>
                      <TableCell>
                        <Button variant="secondary" size="sm" onClick={() => void retryPunchJob(row.id)}>
                          Ulang
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Team Filters */}
      {viewMode === 'team' && canViewTeamAttendance && (
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <Select
                label="Employee"
                placeholder="All Employees"
                value={selectedEmployee}
                onChange={(e) => setSelectedEmployee(e.target.value)}
                asyncLoad={employeeAsyncLoad}
              />
              <Select
                label="Department"
                placeholder="All Departments"
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                options={departments.map(dept => ({
                  value: dept.id,
                  label: dept.name,
                }))}
              />
              <div className="flex items-end">
                <Button variant="secondary" loading={exporting} onClick={() => void downloadExcelReport()}>
                  <Download className="h-4 w-4 mr-2" />
                  Export Excel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Attendance Table */}
      <Card padding="none">
        <CardHeader className="p-4 border-b">
          <CardTitle>Attendance Records</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              {viewMode === 'team' && <TableHead>Employee</TableHead>}
              <TableHead>Status</TableHead>
              <TableHead className="hidden sm:table-cell">Clock In</TableHead>
              <TableHead className="hidden sm:table-cell">Clock Out</TableHead>
              <TableHead>Worked</TableHead>
              <TableHead className="hidden lg:table-cell">OT (Calc)</TableHead>
              <TableHead className="hidden lg:table-cell">OT (Approved)</TableHead>
              <TableHead className="hidden lg:table-cell">Location</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableLoadingState colSpan={viewMode === 'team' ? 9 : 8} />
            ) : calendarData.length === 0 ? (
              <TableEmptyState message="No attendance records found" colSpan={viewMode === 'team' ? 9 : 8} />
            ) : (
              calendarData.map(({ date, dateStr, record, isWeekend, isToday }) => (
                <TableRow key={dateStr} className={isToday ? 'bg-primary-50' : isWeekend ? 'bg-warm-50' : ''}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className={isToday ? 'font-bold text-primary-600' : ''}>
                        {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      {isToday && (
                        <Badge variant="info">Today</Badge>
                      )}
                    </div>
                  </TableCell>
                  {viewMode === 'team' && (
                    <TableCell>
                      {record?.employee ? `${record.employee.firstName} ${record.employee.lastName}` : '-'}
                    </TableCell>
                  )}
                  <TableCell>
                    {record ? (
                      <Badge variant={getStatusBadgeVariant(record.status)}>
                        {record.status}
                      </Badge>
                    ) : (
                      <span className="text-warm-400">-</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell whitespace-nowrap">
                    {record?.clockInTime ? formatTime(record.clockInTime) : '-'}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell whitespace-nowrap">
                    {record?.clockOutTime ? formatTime(record.clockOutTime) : '-'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {record?.workedMinutes ? formatMinutesToHoursMinutes(record.workedMinutes) : '-'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell whitespace-nowrap">
                    {record?.otMinutesCalculated ? (
                      <span className="text-orange-600">
                        {formatMinutesToHoursMinutes(record.otMinutesCalculated)}
                      </span>
                    ) : '-'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell whitespace-nowrap">
                    {record?.otMinutesApproved !== undefined && record?.otMinutesApproved !== null ? (
                      <span className="text-emerald-600">
                        {formatMinutesToHoursMinutes(record.otMinutesApproved)}
                      </span>
                    ) : '-'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell whitespace-nowrap">
                    {(record?.clockInLatitude != null && record?.clockInLongitude != null) || (record?.clockOutLatitude != null && record?.clockOutLongitude != null) ? (
                      <div className="flex flex-col gap-0.5">
                        {record?.clockInLatitude != null && record?.clockInLongitude != null && (
                          <a
                            href={`https://www.google.com/maps?q=${record.clockInLatitude},${record.clockInLongitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary-600 hover:underline flex items-center gap-0.5"
                          >
                            <MapPin className="h-3 w-3" />In
                          </a>
                        )}
                        {record?.clockOutLatitude != null && record?.clockOutLongitude != null && (
                          <a
                            href={`https://www.google.com/maps?q=${record.clockOutLatitude},${record.clockOutLongitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary-600 hover:underline flex items-center gap-0.5"
                          >
                            <MapPin className="h-3 w-3" />Out
                          </a>
                        )}
                      </div>
                    ) : '-'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <CameraModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handlePhotoCaptured}
        title={cameraTitle}
        loading={clockingIn || clockingOut}
      />
    </div>
  );
}
