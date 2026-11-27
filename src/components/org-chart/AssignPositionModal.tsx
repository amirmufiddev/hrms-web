'use client';

import { useCallback, useEffect, useState } from 'react';
import { Modal, ModalFooter, Button, Input } from '@/components/ui';
import { employeesApi } from '@/lib/api';
import { Employee } from '@/types';

export interface AssignPositionEmployee {
  id: string;
  name: string;
  employeeCode?: string;
}

export interface AssignPositionModalProps {
  isOpen: boolean;
  onClose: () => void;
  positionId: string;
  positionTitle: string;
  positionCode?: string | null;
  assigned: AssignPositionEmployee[];
  onAssigned: () => void;
}

export function AssignPositionModal({
  isOpen,
  onClose,
  positionId,
  positionTitle,
  positionCode,
  assigned,
  onAssigned,
}: AssignPositionModalProps) {
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Employee[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setSearchResults([]);
      setError('');
      setBusyId(null);
    }
  }, [isOpen]);

  const handleSearchChange = useCallback(
    async (value: string) => {
      setSearch(value);
      setError('');

      if (!value.trim()) {
        setSearchResults([]);
        return;
      }

      setSearching(true);
      try {
        const response = await employeesApi.getAll({
          search: value,
          status: 'ACTIVE',
          limit: 20,
        });
        const employees: Employee[] = response.data?.data || response.data || [];
        const ids = new Set(assigned.map((employee) => employee.id));
        setSearchResults(employees.filter((employee) => !ids.has(employee.id)));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to search employees');
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    },
    [assigned],
  );

  const handleAssign = async (employee: Employee) => {
    setError('');
    setBusyId(employee.id);
    try {
      await employeesApi.update(employee.id, { designationId: positionId });
      setSearchResults((prev) => prev.filter((item) => item.id !== employee.id));
      onAssigned();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign employee');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnassign = async (employee: AssignPositionEmployee) => {
    setError('');
    setBusyId(employee.id);
    try {
      await employeesApi.update(employee.id, { designationId: null });
      onAssigned();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unassign employee');
    } finally {
      setBusyId(null);
    }
  };

  const title = `${positionTitle}${positionCode ? ` (${positionCode})` : ''}`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      <div className="space-y-6">
        <section>
          <h4 className="text-sm font-medium text-warm-700 mb-2">Assigned employees</h4>
          {assigned.length === 0 ? (
            <p className="text-sm text-warm-500">No employees assigned to this position.</p>
          ) : (
            <ul className="space-y-2">
              {assigned.map((employee) => (
                <li
                  key={employee.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-warm-200 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-warm-900">{employee.name}</p>
                    {employee.employeeCode && (
                      <p className="text-xs text-warm-500">{employee.employeeCode}</p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={busyId === employee.id}
                    aria-label={`Unassign ${employee.name}`}
                    onClick={() => handleUnassign(employee)}
                  >
                    Unassign
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <Input
            label="Search employees"
            value={search}
            placeholder="Search by name or employee code"
            onChange={(event) => handleSearchChange(event.target.value)}
          />
          {searching && <p className="mt-2 text-sm text-warm-500">Searching...</p>}
          {searchResults.length > 0 && (
            <ul className="mt-3 space-y-2">
              {searchResults.map((employee) => {
                const fullName = `${employee.firstName} ${employee.lastName}`;
                return (
                  <li
                    key={employee.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-warm-200 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-warm-900">{fullName}</p>
                      {employee.employeeCode && (
                        <p className="text-xs text-warm-500">{employee.employeeCode}</p>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      loading={busyId === employee.id}
                      aria-label={`Assign ${employee.firstName} ${employee.lastName}`}
                      onClick={() => handleAssign(employee)}
                    >
                      Assign
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>

      <ModalFooter>
        <Button type="button" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </Modal>
  );
}
