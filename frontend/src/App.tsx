import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { SymptomsPage } from './pages/SymptomsPage';
import { HospitalsPage } from './pages/HospitalsPage';
import { ReportsPage } from './pages/ReportsPage';
import { CaretakersPage } from './pages/CaretakersPage';
import { DietPage } from './pages/DietPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthPage } from './pages/AuthPage';

export function AppRoutes() {
  const [announcement, setAnnouncement] = useState('');

  return (
    <Layout announcement={announcement} onAnnounce={setAnnouncement}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/symptoms" element={<SymptomsPage onAnnounce={setAnnouncement} />} />
        <Route path="/hospitals" element={<HospitalsPage />} />
        <Route path="/reports" element={<ReportsPage onAnnounce={setAnnouncement} />} />
        <Route path="/caretakers" element={<CaretakersPage onAnnounce={setAnnouncement} />} />
        <Route path="/diet" element={<DietPage onAnnounce={setAnnouncement} />} />
        <Route path="/profile" element={<ProfilePage onAnnounce={setAnnouncement} />} />
        <Route path="/auth" element={<AuthPage onAnnounce={setAnnouncement} />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
