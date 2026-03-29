import { Badge } from './ui/badge';
import { AlertCircle, AlertTriangle, Info, ChevronRight } from 'lucide-react';
import { ReportIssueButton } from './ReportIssue';

interface AlertItemProps {
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  onClick?: () => void;
  reportContext?: string;
}

export function AlertItem({ priority, title, description, onClick, reportContext }: AlertItemProps) {
  const getIcon = () => {
    switch (priority) {
      case 'high':
        return <AlertCircle className="text-red-600" size={20} />;
      case 'medium':
        return <AlertTriangle className="text-yellow-600" size={20} />;
      case 'low':
        return <Info className="text-blue-600" size={20} />;
    }
  };

  const getBadgeColor = () => {
    switch (priority) {
      case 'high':
        return 'destructive';
      case 'medium':
        return 'secondary';
      case 'low':
        return 'outline';
    }
  };

  const getBgColor = () => {
    switch (priority) {
      case 'high':
        return 'bg-red-50 border-red-200 hover:bg-red-100 hover:border-red-300';
      case 'medium':
        return 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100 hover:border-yellow-300';
      case 'low':
        return 'bg-blue-50 border-blue-200 hover:bg-blue-100 hover:border-blue-300';
    }
  };

  return (
    <div
      onClick={onClick}
      className={`${getBgColor()} border rounded-lg p-4 flex items-start gap-3 transition-all duration-150 ${
        onClick ? 'cursor-pointer group' : ''
      }`}
    >
      <div className="mt-0.5">{getIcon()}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1">
          <p className="font-medium text-slate-900 text-sm">{title}</p>
          <Badge variant={getBadgeColor()} className="text-xs shrink-0">
            {priority.toUpperCase()}
          </Badge>
        </div>
        <p className="text-xs text-slate-600">{description}</p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <ReportIssueButton
          context={reportContext ?? title}
          variant="icon"
          defaultIssueType={priority === 'high' ? 'Machine' : priority === 'medium' ? 'Quality' : 'Delay'}
        />
        {onClick && (
          <div className="mt-0.5 opacity-40 group-hover:opacity-100 transition-opacity">
            <ChevronRight className="text-slate-500" size={16} />
          </div>
        )}
      </div>
    </div>
  );
}