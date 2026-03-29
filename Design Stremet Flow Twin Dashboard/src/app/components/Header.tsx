import { User, Activity } from 'lucide-react';
import { Badge } from './ui/badge';

export function Header() {
  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  
  const currentTime = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <header className="bg-white border-b border-slate-200 px-8 py-4 mb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-teal-500 rounded-lg flex items-center justify-center">
            <Activity className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Stremet Flow Twin Dashboard</h1>
            <p className="text-sm text-slate-500">Real-time monitoring of storage, digital twin simulation, and physical production flow.</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 px-3 py-1">
            <span className="w-2 h-2 bg-green-500 rounded-full mr-2 inline-block"></span>
            System Online
          </Badge>
          
          <div className="text-right">
            <div className="text-sm font-medium text-slate-900">{currentTime}</div>
            <div className="text-xs text-slate-500">{currentDate}</div>
          </div>
          
          <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
            <User className="text-slate-600" size={20} />
          </div>
        </div>
      </div>
    </header>
  );
}
