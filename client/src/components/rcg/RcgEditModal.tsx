import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import type { RuleCollectionGroup } from '../../types/firewall';

const SLUG = /^[a-zA-Z0-9][a-zA-Z0-9\-]*$/;

const schema = z.object({
  rule_collection_group_name: z
    .string()
    .min(1, 'Name is required')
    .regex(SLUG, 'Only letters, numbers, and hyphens — no spaces'),
  priority: z.coerce
    .number()
    .min(100, 'Min 100')
    .max(65000, 'Max 65000'),
});

type FormValues = z.infer<typeof schema>;

interface RcgEditModalProps {
  open: boolean;
  onClose: () => void;
  rcg: RuleCollectionGroup;
  existingPriorities: Set<number>;
  onSave: (values: FormValues) => Promise<void>;
}

export function RcgEditModal({ open, onClose, rcg, existingPriorities, onSave }: RcgEditModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      rule_collection_group_name: rcg.rule_collection_group_name,
      priority: rcg.priority,
    },
  });

  useEffect(() => {
    reset({ rule_collection_group_name: rcg.rule_collection_group_name, priority: rcg.priority });
  }, [rcg, reset]);

  const watchedPriority = watch('priority');
  const isPriorityConflict =
    existingPriorities.has(Number(watchedPriority)) && Number(watchedPriority) !== rcg.priority;

  async function onSubmit(values: FormValues) {
    await onSave(values);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Rule Collection Group"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button variant="primary" loading={isSubmitting} onClick={handleSubmit(onSubmit)}>Save</Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <Input
          label="Name"
          {...register('rule_collection_group_name')}
          error={errors.rule_collection_group_name?.message}
        />
        <Input
          label="Priority"
          type="number"
          {...register('priority')}
          error={errors.priority?.message}
          hint={
            isPriorityConflict
              ? undefined
              : 'Must be unique across this policy (100–65000)'
          }
        />
        {isPriorityConflict && (
          <p className="text-xs text-red-400">
            Priority {watchedPriority} is already in use by another rule collection group.
          </p>
        )}
      </form>
    </Modal>
  );
}
