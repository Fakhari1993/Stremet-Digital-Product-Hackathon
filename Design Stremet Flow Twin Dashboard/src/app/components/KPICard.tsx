import { Card, CardContent } from './ui/card';
import { LucideIcon } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string;
  status: string;
  icon: LucideIcon;
  statusColor?: string;
  onClick?: () => void;
}

export function KPICard({ title, value, status, icon: Icon, statusColor = 'text-slate-500', onClick }: KPICardProps) {
  return (
    <Card
      className={`hover:shadow-md transition-shadow ${onClick ? 'cursor-pointer hover:scale-105 transition-transform' : ''}`}
      onClick={onClick}
    >
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm text-slate-600 mb-2">{title}</p>
            <p className="text-3xl font-semibold text-slate-900 mb-1">{value}</p>
            <p className={`text-xs ${statusColor}`}>{status}</p>
          </div>
          <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
            <Icon className="text-blue-600" size={24} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}