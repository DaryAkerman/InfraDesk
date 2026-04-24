import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import type { WafCustomRule, WafMatchCondition, WafMatchVariable } from '../../types/wafPolicy';

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (rule: WafCustomRule) => void;
  existing?: WafCustomRule;
}

// ─── Option definitions ───────────────────────────────────────────────────────

interface VariableOption {
  value: string;
  label: string;
  selectorLabel?: string;   // if set, a selector field is shown with this label
  selectorPlaceholder?: string;
}

const VARIABLE_OPTIONS: VariableOption[] = [
  { value: 'RemoteAddr',      label: 'Remote address' },
  { value: 'RequestMethod',   label: 'Request method' },
  { value: 'QueryString',     label: 'Query string' },
  { value: 'PostArgs',        label: 'Post args',        selectorLabel: 'Arg name',     selectorPlaceholder: 'e.g. username' },
  { value: 'RequestUri',      label: 'Request URI' },
  { value: 'RequestHeaders',  label: 'Request header',   selectorLabel: 'Header name',  selectorPlaceholder: 'e.g. user-agent' },
  { value: 'RequestBody',     label: 'Request body' },
  { value: 'RequestCookies',  label: 'Request cookies',  selectorLabel: 'Cookie name',  selectorPlaceholder: 'e.g. session' },
];

const VARIABLE_MAP = new Map(VARIABLE_OPTIONS.map((o) => [o.value, o]));

// Operators that don't require match values
const NO_VALUE_OPERATORS = new Set(['Any']);

const OPERATOR_OPTIONS = [
  { value: 'Any',                label: 'Any (exists)' },
  { value: 'IPMatch',            label: 'IP match' },
  { value: 'GeoMatch',           label: 'Geo match' },
  { value: 'Equal',              label: 'Equal' },
  { value: 'Contains',           label: 'Contains' },
  { value: 'BeginsWith',         label: 'Begins with' },
  { value: 'EndsWith',           label: 'Ends with' },
  { value: 'Regex',              label: 'Regex' },
  { value: 'LessThan',           label: 'Less than (size)' },
  { value: 'GreaterThan',        label: 'Greater than (size)' },
  { value: 'LessThanOrEqual',    label: 'Less than or equal (size)' },
  { value: 'GreaterThanOrEqual', label: 'Greater than or equal (size)' },
];

const ACTION_OPTIONS = [
  { value: 'Allow', label: 'Allow' },
  { value: 'Block', label: 'Block' },
  { value: 'Log',   label: 'Log' },
];

const TRANSFORM_OPTIONS = [
  { value: 'Lowercase',        label: 'Lowercase' },
  { value: 'Trim',             label: 'Trim' },
  { value: 'UrlDecode',        label: 'URL decode' },
  { value: 'UrlEncode',        label: 'URL encode' },
  { value: 'RemoveNulls',      label: 'Remove nulls' },
  { value: 'HtmlEntityDecode', label: 'HTML entity decode' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function emptyCondition(): WafMatchCondition {
  return {
    operator: 'Equal',
    match_values: [''],
    match_variables: [{ variable_name: 'RequestHeaders', selector: '' }],
    negation_condition: false,
  };
}

function emptyRule(): WafCustomRule {
  return {
    name: '',
    priority: 1,
    rule_type: 'MatchRule',
    action: 'Block',
    match_conditions: [emptyCondition()],
  };
}

// ─── Match Values Editor ──────────────────────────────────────────────────────

function MatchValuesEditor({
  values,
  operator,
  onChange,
}: {
  values: string[];
  operator: string;
  onChange: (v: string[]) => void;
}) {
  const placeholder =
    operator === 'IPMatch'   ? 'e.g. 192.168.1.0/24' :
    operator === 'GeoMatch'  ? 'e.g. US' :
    operator === 'Regex'     ? 'e.g. ^/api/.*' :
    operator.includes('Than') ? 'size in bytes' : 'value';

  return (
    <div className="space-y-1">
      {values.map((v, i) => (
        <div key={i} className="flex gap-1">
          <input
            className="flex-1 bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-brand-500"
            value={v}
            placeholder={placeholder}
            onChange={(e) => {
              const next = [...values];
              next[i] = e.target.value;
              onChange(next);
            }}
          />
          {values.length > 1 && (
            <button type="button" onClick={() => onChange(values.filter((_, j) => j !== i))} className="p-1 text-gray-500 hover:text-red-400">
              <Trash2 size={12} />
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...values, ''])}
        className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1"
      >
        <Plus size={11} /> Add value
      </button>
    </div>
  );
}

// ─── Single Match Variable Row ────────────────────────────────────────────────

function MatchVariableRow({
  mv,
  onUpdate,
  onRemove,
  canRemove,
}: {
  mv: WafMatchVariable;
  onUpdate: (v: WafMatchVariable) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const varDef = VARIABLE_MAP.get(mv.variable_name);

  return (
    <div className="flex gap-1.5 items-center">
      <select
        className="bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white focus:outline-none flex-shrink-0"
        value={mv.variable_name}
        onChange={(e) => onUpdate({ variable_name: e.target.value })}
      >
        {VARIABLE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      {varDef?.selectorLabel && (
        <input
          className="flex-1 bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-brand-500"
          value={mv.selector ?? ''}
          placeholder={varDef.selectorPlaceholder ?? varDef.selectorLabel}
          onChange={(e) => onUpdate({ ...mv, selector: e.target.value })}
        />
      )}

      {canRemove && (
        <button type="button" onClick={onRemove} className="p-1 text-gray-500 hover:text-red-400 flex-shrink-0">
          <Trash2 size={12} />
        </button>
      )}
    </div>
  );
}

// ─── Single Condition Editor ──────────────────────────────────────────────────

function ConditionEditor({
  cond,
  index,
  total,
  onChange,
  onRemove,
}: {
  cond: WafMatchCondition;
  index: number;
  total: number;
  onChange: (c: WafMatchCondition) => void;
  onRemove: () => void;
}) {
  const noValues = NO_VALUE_OPERATORS.has(cond.operator);

  function updateVariable(i: number, mv: WafMatchVariable) {
    const next = [...cond.match_variables];
    next[i] = mv;
    onChange({ ...cond, match_variables: next });
  }

  function removeVariable(i: number) {
    onChange({ ...cond, match_variables: cond.match_variables.filter((_, j) => j !== i) });
  }

  function addVariable() {
    onChange({ ...cond, match_variables: [...cond.match_variables, { variable_name: 'RequestHeaders', selector: '' }] });
  }

  return (
    <div className="border border-gray-700 rounded-lg p-3 space-y-3 bg-gray-800/20">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
          {total > 1 ? `Condition ${index + 1}` : 'Condition'}
        </span>
        {total > 1 && (
          <button type="button" onClick={onRemove} className="p-1 text-gray-600 hover:text-red-400">
            <Trash2 size={12} />
          </button>
        )}
      </div>

      {/* Match variables */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5 font-medium">Match variable</label>
        <div className="space-y-1.5">
          {cond.match_variables.map((mv, i) => (
            <MatchVariableRow
              key={i}
              mv={mv}
              onUpdate={(v) => updateVariable(i, v)}
              onRemove={() => removeVariable(i)}
              canRemove={cond.match_variables.length > 1}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={addVariable}
          className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 mt-1.5"
        >
          <Plus size={11} /> Add variable
        </button>
      </div>

      {/* Operator + Negate */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs text-gray-400 mb-1 font-medium">Condition</label>
          <select
            className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1.5 text-xs text-white focus:outline-none"
            value={cond.negation_condition ? 'is not' : 'is'}
            onChange={(e) => onChange({ ...cond, negation_condition: e.target.value === 'is not' })}
          >
            <option value="is">Is</option>
            <option value="is not">Is not</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1 font-medium">Operator</label>
          <select
            className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1.5 text-xs text-white focus:outline-none"
            value={cond.operator}
            onChange={(e) => {
              const op = e.target.value;
              onChange({
                ...cond,
                operator: op,
                match_values: NO_VALUE_OPERATORS.has(op) ? [] : (cond.match_values.length ? cond.match_values : ['']),
              });
            }}
          >
            {OPERATOR_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Match values (hidden for Any operator) */}
      {!noValues && (
        <div>
          <label className="block text-xs text-gray-400 mb-1 font-medium">Match values</label>
          <MatchValuesEditor
            values={cond.match_values.length ? cond.match_values : ['']}
            operator={cond.operator}
            onChange={(v) => onChange({ ...cond, match_values: v })}
          />
        </div>
      )}

      {/* Transforms */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5 font-medium">Transform</label>
        <div className="flex flex-wrap gap-3">
          {TRANSFORM_OPTIONS.map((t) => (
            <label key={t.value} className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={(cond.transforms ?? []).includes(t.value)}
                onChange={(e) => {
                  const current = cond.transforms ?? [];
                  onChange({
                    ...cond,
                    transforms: e.target.checked
                      ? [...current, t.value]
                      : current.filter((v) => v !== t.value),
                  });
                }}
                className="w-3.5 h-3.5 accent-brand-500"
              />
              {t.label}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function WafCustomRuleModal({ open, onClose, onSave, existing }: Props) {
  const [rule, setRule] = useState<WafCustomRule>(() =>
    existing
      ? JSON.parse(JSON.stringify(existing)) as WafCustomRule
      : emptyRule()
  );
  const [error, setError] = useState('');

  function updateCondition(i: number, cond: WafMatchCondition) {
    const next = [...rule.match_conditions];
    next[i] = cond;
    setRule({ ...rule, match_conditions: next });
  }

  function removeCondition(i: number) {
    setRule({ ...rule, match_conditions: rule.match_conditions.filter((_, j) => j !== i) });
  }

  function addCondition() {
    setRule({ ...rule, match_conditions: [...rule.match_conditions, emptyCondition()] });
  }

  function handleSave() {
    if (!rule.name.trim()) { setError('Name is required'); return; }
    if (rule.priority < 1) { setError('Priority must be ≥ 1'); return; }
    if (rule.match_conditions.length === 0) { setError('At least one match condition is required'); return; }
    for (const cond of rule.match_conditions) {
      if (cond.match_variables.length === 0) { setError('Each condition needs at least one match variable'); return; }
      if (!NO_VALUE_OPERATORS.has(cond.operator) && (cond.match_values.length === 0 || cond.match_values.some((v) => !v.trim()))) {
        setError('Match values must not be empty');
        return;
      }
    }
    setError('');
    onSave(rule);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Edit Custom Rule' : 'Add Custom Rule'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="sm" onClick={handleSave}>
            {existing ? 'Save Changes' : 'Add Rule'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error && (
          <p className="text-xs text-red-400 bg-red-900/20 border border-red-700/40 rounded px-3 py-2">{error}</p>
        )}

        {/* Name + Priority + Action */}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <Input
              label="Rule Name"
              value={rule.name}
              onChange={(e) => setRule({ ...rule, name: e.target.value })}
              placeholder="e.g. BlockLogicApps"
            />
          </div>
          <div>
            <Input
              label="Priority"
              type="number"
              value={String(rule.priority)}
              onChange={(e) => setRule({ ...rule, priority: Math.max(1, Number(e.target.value)) })}
              placeholder="1–999"
            />
          </div>
          <div>
            <Select
              label="Action"
              value={rule.action}
              options={ACTION_OPTIONS}
              onChange={(e) => setRule({ ...rule, action: e.target.value as WafCustomRule['action'] })}
            />
          </div>
        </div>

        {/* Match Conditions */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-medium text-gray-300">Match conditions</p>
              <p className="text-xs text-gray-500 mt-0.5">All conditions must match (AND logic).</p>
            </div>
            <button
              type="button"
              onClick={addCondition}
              className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1"
            >
              <Plus size={12} /> Add condition
            </button>
          </div>

          <div className="space-y-2">
            {rule.match_conditions.map((cond, i) => (
              <ConditionEditor
                key={i}
                cond={cond}
                index={i}
                total={rule.match_conditions.length}
                onChange={(c) => updateCondition(i, c)}
                onRemove={() => removeCondition(i)}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
