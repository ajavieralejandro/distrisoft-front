import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Search,
  ShieldAlert,
  Square,
} from 'lucide-react';
import type { ActionDefinition, ActionGroupCatalog } from '@/types';

type ProfileActionMatrixProps = {
  groups: ActionGroupCatalog[];
  allActions: ActionDefinition[];
  selectedActions: string[];
  onChange: (nextActions: string[]) => void;
  readOnly?: boolean;
};

export const ProfileActionMatrix: React.FC<ProfileActionMatrixProps> = ({
  groups,
  allActions,
  selectedActions,
  onChange,
  readOnly = false,
}) => {
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const actionByCode = useMemo(() => {
    const map = new Map<string, ActionDefinition>();
    for (const item of allActions) {
      map.set(item.code, item);
    }
    return map;
  }, [allActions]);

  const selectedSet = useMemo(() => new Set<string>(selectedActions), [selectedActions]);

  const expandDependencies = (codes: Iterable<string>): string[] => {
    const next = new Set<string>();
    const stack = Array.from(codes);
    while (stack.length > 0) {
      const code = stack.pop()!;
      if (next.has(code)) continue;
      if (!actionByCode.has(code)) continue;
      next.add(code);
      const def = actionByCode.get(code);
      if (def) {
        for (const req of def.requires) {
          if (!next.has(req)) stack.push(req);
        }
      }
    }
    return allActions.map((a) => a.code).filter((code) => next.has(code));
  };

  const removeWithDependents = (codesToRemove: Iterable<string>): string[] => {
    const removing = new Set<string>(codesToRemove);
    let changed = true;
    while (changed) {
      changed = false;
      for (const action of allActions) {
        if (removing.has(action.code)) continue;
        if (action.requires.some((req) => removing.has(req))) {
          removing.add(action.code);
          changed = true;
        }
      }
    }
    return selectedActions.filter((code) => !removing.has(code));
  };

  const toggleAction = (code: string) => {
    if (readOnly) return;
    if (selectedSet.has(code)) {
      onChange(removeWithDependents([code]));
    } else {
      onChange(expandDependencies([...selectedActions, code]));
    }
  };

  const toggleGroup = (groupActions: ActionDefinition[]) => {
    if (readOnly) return;
    const codes = groupActions.map((a) => a.code);
    const allSelected = codes.every((c) => selectedSet.has(c));
    if (allSelected) {
      onChange(removeWithDependents(codes));
    } else {
      onChange(expandDependencies([...selectedActions, ...codes]));
    }
  };

  const handleSelectAll = () => {
    if (readOnly) return;
    onChange(allActions.map((a) => a.code));
  };

  const handleClearAll = () => {
    if (readOnly) return;
    onChange([]);
  };

  const normalizedSearch = search.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!normalizedSearch) return groups;
    return groups
      .map((group) => ({
        ...group,
        actions: group.actions.filter(
          (a) =>
            a.label.toLowerCase().includes(normalizedSearch) ||
            a.description.toLowerCase().includes(normalizedSearch) ||
            a.code.toLowerCase().includes(normalizedSearch) ||
            group.label.toLowerCase().includes(normalizedSearch),
        ),
      }))
      .filter((group) => group.actions.length > 0);
  }, [groups, normalizedSearch]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar acción por nombre, módulo o código..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
            {selectedActions.length} / {allActions.length} acciones
          </span>
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={handleSelectAll}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                Todas
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                Limpiar
              </button>
            </>
          )}
        </div>
      </div>

      {/* Groups */}
      {filteredGroups.length === 0 ? (
        <div className="text-center py-8 text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
          No se encontraron acciones para &quot;{search}&quot;.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGroups.map((group) => {
            const isCollapsed = Boolean(collapsed[group.group]) && !normalizedSearch;
            const selectedInGroup = group.actions.filter((a) => selectedSet.has(a.code)).length;
            const allInGroupSelected =
              group.actions.length > 0 && selectedInGroup === group.actions.length;

            return (
              <div
                key={group.group}
                className="border border-slate-200 rounded-xl bg-white overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsed((prev) => ({
                        ...prev,
                        [group.group]: !prev[group.group],
                      }))
                    }
                    className="flex items-center gap-2 text-left flex-1 cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="text-sm font-extrabold text-slate-800">{group.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        selectedInGroup > 0
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {selectedInGroup} / {group.actions.length}
                    </span>
                  </button>

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.actions)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-900 cursor-pointer shrink-0"
                    >
                      {allInGroupSelected ? (
                        <>
                          <CheckSquare className="w-4 h-4" />
                          Quitar módulo
                        </>
                      ) : (
                        <>
                          <Square className="w-4 h-4" />
                          Todo el módulo
                        </>
                      )}
                    </button>
                  )}
                </div>

                {!isCollapsed && (
                  <div className="divide-y divide-slate-100">
                    {group.actions.map((action) => {
                      const checked = selectedSet.has(action.code);
                      return (
                        <label
                          key={action.code}
                          className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                            readOnly
                              ? 'cursor-default'
                              : 'cursor-pointer hover:bg-slate-50/80'
                          } ${checked ? 'bg-teal-50/30' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={readOnly}
                            onChange={() => toggleAction(action.code)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 disabled:opacity-60"
                          />
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-800">
                                {action.label}
                              </span>
                              <code className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-mono">
                                {action.code}
                              </code>
                              {action.sensitive && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  <ShieldAlert className="w-3 h-3" />
                                  Sensible
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed">
                              {action.description}
                            </p>
                            {action.requires.length > 0 && (
                              <p className="text-[11px] text-slate-400">
                                Requiere automáticamente:{' '}
                                <span className="font-mono text-slate-500">
                                  {action.requires.join(', ')}
                                </span>
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
