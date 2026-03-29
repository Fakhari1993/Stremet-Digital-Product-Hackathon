import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { ReportIssueButton } from './ReportIssue';

interface Stage {
  name: string;
  completion: number;
  status: 'completed' | 'in-progress' | 'pending' | 'error';
}

interface ProductionLineCardProps {
  title: string;
  subtitle?: string;
  stages: Stage[];
  type: 'virtual' | 'physical';
  onStageClick?: (stage: Stage) => void;
}

export function ProductionLineCard({ title, subtitle, stages, type, onStageClick }: ProductionLineCardProps) {
  const getStatusColor = (status: Stage['status']) => {
    switch (status) {
      case 'completed':
        return 'default';
      case 'in-progress':
        return 'secondary';
      case 'pending':
        return 'outline';
      case 'error':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const getStatusText = (status: Stage['status']) => {
    switch (status) {
      case 'completed':
        return 'Complete';
      case 'in-progress':
        return 'Active';
      case 'pending':
        return 'Pending';
      case 'error':
        return 'Error';
      default:
        return 'Unknown';
    }
  };

  const bgColor = type === 'virtual' ? 'bg-blue-50' : 'bg-slate-50';
  const borderColor = type === 'virtual' ? 'border-blue-200' : 'border-slate-300';

  const isClickable = !!onStageClick;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${type === 'virtual' ? 'bg-blue-500' : 'bg-slate-700'}`}></span>
              {title}
            </CardTitle>
            {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
          </div>
          <ReportIssueButton
            context={`${title}`}
            variant="compact"
            defaultIssueType={type === 'physical' ? 'Machine' : 'Data'}
          />
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-5 gap-4">
          {stages.map((stage, index) => (
            <div
              key={index}
              className={`${bgColor} ${borderColor} border rounded-lg p-4 space-y-3 ${
                isClickable ? 'cursor-pointer hover:shadow-md hover:scale-105 transition-all' : ''
              }`}
              onClick={() => isClickable && onStageClick(stage)}
            >
              <div className="text-center">
                <p className="text-sm font-medium text-slate-900 mb-2">{stage.name}</p>
                <p className="text-2xl font-semibold text-slate-900">{stage.completion}%</p>
              </div>
              <Progress value={stage.completion} className="h-2" />
              <div className="flex items-center justify-between">
                <Badge variant={getStatusColor(stage.status)} className="text-xs">
                  {getStatusText(stage.status)}
                </Badge>
                <ReportIssueButton
                  context={`${stage.name}${type === 'physical' ? '' : ' (Virtual)'}`}
                  variant="icon"
                  defaultIssueType={stage.status === 'error' ? 'Machine' : undefined}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}