import Navbar from './components/Navbar.tsx';
import { InterviewProvider, useInterviewContext } from './context/InterviewContext.tsx';
import AnalyticsPage from './pages/AnalyticsPage.tsx';
import DashboardPage from './pages/DashboardPage.tsx';
import HistoryPage from './pages/HistoryPage.tsx';
import InterviewRoomPage from './pages/InterviewRoomPage.tsx';

function AppContent() {
  const { view } = useInterviewContext();

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14] text-slate-100">
      <Navbar />
      <div className="flex-1">
        {view === 'dashboard' && <DashboardPage />}
        {view === 'room' && <InterviewRoomPage />}
        {view === 'history' && <HistoryPage />}
        {view === 'analytics' && <AnalyticsPage />}
      </div>
      <footer className="border-t border-slate-800/70 py-6 text-center text-xs text-slate-500">
        InterviewX AI — Personal Voice & Technical Interview Coach
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <InterviewProvider>
      <AppContent />
    </InterviewProvider>
  );
}
