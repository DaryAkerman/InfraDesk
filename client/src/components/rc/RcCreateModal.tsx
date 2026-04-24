import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import type { CreateRcPayload, EnvironmentKey } from '../../types/firewall';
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
  envKey: EnvironmentKey;
  rcgId: string;
  existingNames: string[];
  existingPriorities: Set<number>;
}

export function RcCreateModal({ open, onClose, envKey, rcgId, existingNames, existingPriorities }: Props) {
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
      type: 'NetworkRuleCollection',
      action: 'Allow',
      rule_priority: 100,
    },
  });

  const watchedName     = watch('name');
  const watchedPriority = watch('rule_priority');

  const isNameConflict     = !!watchedName && existingNames.includes(watchedName);
  const isPriorityConflict = existingPriorities.has(Number(watchedPriority));

  async function onSubmit(values: FormValues) {
    if (isNameConflict || isPriorityConflict) return;
    const state = await api.createRc(envKey, rcgId, values as CreateRcPayload);
    setPolicyState(state);
    toast.success('Rule collection created');
    reset();
    onClose();
  }

  function handleClose() {
    reset();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Add Rule Collection"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>Cancel</Button>
          <Button
            variant="primary"
            loading={isSubmitting}
            onClick={handleSubmit(onSubmit)}
            disabled={isNameConflict || isPriorityConflict}
          >
            Create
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
          <Input label="Priority" type="number" {...register('rule_priority')} error={errors.rule_priority?.message} hint="Must be unique within this group (100–65000)" />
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
