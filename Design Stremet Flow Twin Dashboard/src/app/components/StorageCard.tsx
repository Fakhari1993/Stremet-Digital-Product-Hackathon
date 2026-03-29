import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { LucideIcon } from 'lucide-react';
import { ReportIssueButton } from './ReportIssue';

interface StorageCardProps {
  title: string;
  icon: LucideIcon;
  currentValue: string;
  maxValue: string;
  progress: number;
  status: string;
  statusVariant?: 'default' | 'secondary' | 'destructive' | 'outline';
  description: string;
  onClick?: () => void;
}

export function StorageCard({
  title,
  icon: Icon,
  currentValue,
  maxValue,
  progress,
  status,
  statusVariant = 'default',
  description,
  onClick
}: StorageCardProps) {
  return (
    <Card
      className={`hover:shadow-md transition-shadow ${onClick ? 'cursor-pointer hover:scale-105 transition-transform' : ''}`}
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-teal-50 rounded-lg flex items-center justify-center">
              <Icon className="text-teal-600" size={20} />
            </div>
            <CardTitle className="text-lg">{title}</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={statusVariant}>{status}</Badge>
            <ReportIssueButton
              context={`Storage Intelligence – ${title}`}
              variant="icon"
              defaultIssueType="Data"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div>
            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-3xl font-semibold text-slate-900">{currentValue}</span>
              <span className="text-sm text-slate-500">/ {maxValue}</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
          <p className="text-sm text-slate-600">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}