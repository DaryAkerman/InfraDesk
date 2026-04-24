import { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { NetworkRuleForm } from '../rules/NetworkRuleForm';
import { ApplicationRuleForm } from '../rules/ApplicationRuleForm';
import { DnatRuleForm } from '../rules/DnatRuleForm';
import type {
  RuleCollectionType,
  CreateRcgPayload,
  NetworkRule,
  ApplicationRule,
  DnatRule,
} from '../../types/firewall';

// ─── RCG / RC form schema ─────────────────────────────────────────────────────

const SLUG = /^[a-zA-Z0-9][a-zA-Z0-9\-]*$/;
const SLUG_MSG = 'Only letters, numbers, and hyphens — no spaces';

const formSchema = z.object({
  rule_collection_group_name: z.string().min(1, 'Required').regex(SLUG, SLUG_MSG),
  rcg_priority: z.coerce.number().min(100).max(65000),
  rc_name: z.string().min(1, 'Required').regex(SLUG, SLUG_MSG),
  rc_type: z.enum(['NetworkRuleCollection', 'ApplicationRuleCollection', 'NatRuleCollection']),
  rc_action: z.enum(['Allow', 'Deny']),
  rc_priority: z.coerce.number().min(100).max(65000),
});

type FormValues = z.infer<typeof formSchema>;

// ─── Props ────────────────────────────────────────────────────────────────────

interface RcgCreateModalProps {
  open: boolean;
  onClose: () => void;
  existingPriorities: Set<number>;
  ipGroups: Record<string, string[]>;
  onSave: (payload: CreateRcgPayload) => Promise<void>;
  /** When set, the Type select is pre-selected and locked to this type. */
  defaultRcType?: RuleCollectionType;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function RcgCreateModal({ open, onClose, existingPriorities, ipGroups, onSave, defaultRcType }: RcgCreateModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      rc_type: defaultRcType ?? 'NetworkRuleCollection',
      rc_action: 'Allow',
      rcg_priority: 100,
      rc_priority: 100,
    },
  });

  // Rule state — one per type, same pattern as RuleModal
  const [networkState, setNetworkState] = useState<Partial<NetworkRule>>({});
  const [appState, setAppState] = useState<Partial<ApplicationRule> & { protocolStrings?: string[] }>({});
  const [dnatState, setDnatState] = useState<Partial<DnatRule>>({});

  // Reset form with the correct type every time the modal opens
  useEffect(() => {
    if (!open) return;
    reset({
      rule_collection_group_name: '',
      rc_name: '',
      rc_type: defaultRcType ?? 'NetworkRuleCollection',
      rc_action: 'Allow',
      rcg_priority: 100,
      rc_priority: 100,
    });
    setNetworkState({});
    setAppState({});
    setDnatState({});
  }, [open, defaultRcType]); // eslint-disable-line react-hooks/exhaustive-deps

  const rcgPriority = watch('rcg_priority');
  const rcType = watch('rc_type');
  const isPriorityConflict = existingPriorities.has(Number(rcgPriority));

  function handleClose() {
    reset();
    setNetworkState({});
    setAppState({});
    setDnatState({});
    onClose();
  }

  async function onSubmit(values: FormValues) {
    if (isPriorityConflict) return;

    // Build typed rule — same logic as RuleModal.handleSave
    let rule: Record<string, unknown>;

    if (values.rc_type === 'NetworkRuleCollection') {
      rule = networkState as Record<string, unknown>;
    } else if (values.rc_type === 'ApplicationRuleCollection') {
      const protos = (appState.protocolStrings ?? []).map((p) => {
        const [type, portStr] = p.split(':');
        return { type: type as 'Http' | 'Https' | 'Mssql', port: parseInt(portStr, 10) };
      });
      const { protocolStrings: _ps, ...rest } = appState;
      rule = { ...rest, protocols: protos };
    } else {
      rule = dnatState as Record<string, unknown>;
    }

    const payload: CreateRcgPayload = {
      rule_collection_group_name: values.rule_collection_group_name,
      priority: values.rcg_priority,
      initial_rule_collection: {
        name: values.rc_name,
        type: values.rc_type as RuleCollectionType,
        action: values.rc_action,
        rule_priority: values.rc_priority,
        rules: [rule as never],
      },
    };

    await onSave(payload);
    handleClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create Rule Collection Group"
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>Cancel</Button>
          <Button
            variant="primary"
            loading={isSubmitting}
            onClick={handleSubmit(onSubmit)}
            disabled={isPriorityConflict}
          >
            Create
          </Button>
        </>
      }
    >
      <div className="space-y-6">

        {/* ── Rule Collection Group ───────────────────────────────────── */}
        <section>
          <h3 className="text-sm font-semibold text-gray-300 mb-3 pb-2 border-b border-gray-700">
            Rule Collection Group
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Name"
              {...register('rule_collection_group_name')}
              error={errors.rule_collection_group_name?.message}
            />
            <div>
              <Input
                label="Priority"
                type="number"
                {...register('rcg_priority')}
                error={errors.rcg_priority?.message}
              />
              {isPriorityConflict && (
                <p className="text-xs text-red-400 mt-1">Priority {rcgPriority} is already in use.</p>
              )}
            </div>
          </div>
        </section>

        {/* ── Initial Rule Collection ─────────────────────────────────── */}
        <section>
          <h3 className="text-sm font-semibold text-gray-300 mb-3 pb-2 border-b border-gray-700">
            Initial Rule Collection
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Name" {...register('rc_name')} error={errors.rc_name?.message} />
            <Input label="Priority" type="number" {...register('rc_priority')} error={errors.rc_priority?.message} />
            <Controller
              name="rc_type"
              control={control}
              render={({ field }) => (
                <Select
                  label="Type"
                  {...field}
                  disabled={!!defaultRcType}
                  options={[
                    { value: 'NetworkRuleCollection', label: 'Network' },
                    { value: 'ApplicationRuleCollection', label: 'Application' },
                    { value: 'NatRuleCollection', label: 'DNAT / NAT' },
                  ]}
                  onChange={(e) => {
                    field.onChange(e);
                    // Reset rule state when type changes
                    setNetworkState({});
                    setAppState({});
                    setDnatState({});
                  }}
                />
              )}
            />
            <Controller
              name="rc_action"
              control={control}
              render={({ field }) => (
                <Select
                  label="Action"
                  {...field}
                  options={[
                    { value: 'Allow', label: 'Allow' },
                    { value: 'Deny', label: 'Deny' },
                  ]}
                />
              )}
            />
          </div>
        </section>

        {/* ── Initial Rule — uses shared form components ──────────────── */}
        <section>
          <h3 className="text-sm font-semibold text-gray-300 mb-3 pb-2 border-b border-gray-700">
            Initial Rule <span className="text-gray-500 font-normal">(required)</span>
          </h3>
          {rcType === 'NetworkRuleCollection' && (
            <NetworkRuleForm value={networkState} onChange={setNetworkState} ipGroups={ipGroups} />
          )}
          {rcType === 'ApplicationRuleCollection' && (
            <ApplicationRuleForm value={appState} onChange={setAppState} ipGroups={ipGroups} />
          )}
          {rcType === 'NatRuleCollection' && (
            <DnatRuleForm value={dnatState} onChange={setDnatState} />
          )}
        </section>

      </div>
    </Modal>
  );
}
