import { Badge, type BadgeTone } from '@/app/components/ui';
import type { AdminUser } from './types';

const roleBadge: Record<AdminUser['role'], { tone: BadgeTone; label: string }> = {
  admin: { tone: 'ink', label: 'Admin' },
  instructor: { tone: 'brand', label: 'Instructor' },
  student: { tone: 'neutral', label: 'Student' },
  '': { tone: 'outline', label: 'No role yet' },
};

export function RoleBadge({ role }: { role: AdminUser['role'] }) {
  const { tone, label } = roleBadge[role] ?? roleBadge[''];
  return <Badge tone={tone}>{label}</Badge>;
}
