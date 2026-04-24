import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import type { RuleCollection, EnvironmentKey } from '../../types/firewall';
import * as api from '../../api/firewallApi';
import { useFirewallStore } from '../../store/firewallStore';
import toast from 'react-hot-toast';

const SLUG = /^[a-zA-Z0-9][a-zA-Z0-9\-]*$/;

const schema = z.object({
  name: z
    .string()
    .min(1, 'Required')
    .regex(SLUG, 'Only letters, numbers, and hyphens — no spaces'),
  type: z.enum(['NetworkRuleCollection', 'ApplicationRuleCollection', 'NatRuleCollection']),
  action: z.enum(['Allow', 'Deny']),
  rule_priority: z.coerce.number().min(100, 'Min 100').max(65000, 'Max 65000'),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
  rc: RuleCollection;
  envKey: EnvironmentKey;
  rcgId: string;
  /** All RC names in the parent RCG (including this one — self-check is excluded inside). */
  siblingNames: string[];
  /** All RC priorities in the parent RCG (including this one — self-check is excluded inside). */
  siblingPriorities: Set<number>;
}

export function RcEditModal({ open, onClose, rc, envKey, rcgId, siblingNames, siblingPriorities }: Props) {
  const { setPolicyState } = useFirewallStore();
  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: rc.name,
      type: rc.type,
      action: rc.action,
      rule_priority: rc.rule_priority,
    },
  });

  useEffect(() => {
    reset({ name: rc.name, type: rc.type, action: rc.action, rule_priority: rc.rule_priority });
  }, [rc, reset]);

  const watchedName     = watch('name');
  const watchedPriority = watch('rule_priority');

  // Exclude self when checking for conflicts
  const otherNames      = siblingNames.filter((n) => n !== rc.name);
  const otherPriorities = new Set([...siblingPriorities].filter((p) => p !== rc.rule_priority));

  const isNameConflict     = !!watchedName && otherNames.includes(watchedName);
  const isPriorityConflict = otherPriorities.has(Number(watchedPriority));

  async function onSubmit(values: FormValues) {
    if (isNameConflict || isPriorityConflict) return;
    const state = await api.updateRc(envKey, rcgId, rc.id, values);
    setPolicyState(state);
    toast.success('Rule collection updated');
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Rule Collection"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button
            variant="primary"
            loading={isSubmitting}
            onClick={handleSubmit(onSubmit)}
            disabled={isNameConflict || isPriorityConflict}
          >
            Save
          </Button>
        </>
      }
    >
      <form className="space-y-4">
        <div>
          <Input label="Name" {...register('name')} error={errors.name?.message} />
          {isNameConflict && (
            <p className="text-xs text-red-400 mt-1">
              A rule collection named "{watchedName}" already exists in this group.
            </p>
          )}
        </div>
        <div>
          <Input
            label="Priority"
            type="number"
            {...register('rule_priority')}
            error={errors.rule_priority?.message}
            hint="Must be unique within this group (100–65000)"
          />
          {isPriorityConflict && !errors.rule_priority && (
            <p className="text-xs text-red-400 mt-1">
              Priority {watchedPriority} is already used by another rule collection in this group.
            </p>
          )}
        </div>
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <Select
              label="Type"
              {...field}
              options={[
                { value: 'NetworkRuleCollection', label: 'Network' },
                { value: 'ApplicationRuleCollection', label: 'Application' },
                { value: 'NatRuleCollection', label: 'DNAT / NAT' },
              ]}
            />
          )}
        />
        <Controller
          name="action"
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
      </form>
    </Modal>
  );
}
