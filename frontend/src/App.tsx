import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import AdminRoute from './components/AdminRoute';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AddBlock from './pages/AddBlock';
import EditBlock from './pages/EditBlock';
import AgentMaster from './pages/AgentMaster';
import AirlineMaster from './pages/AirlineMaster';
import AllocateSeats from './pages/AllocateSeats';
import BlockDetail from './pages/BlockDetail';
import UserManagement from './pages/UserManagement';
import AuditTrail from './pages/AuditTrail';
import ChangePassword from './pages/ChangePassword';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/blocks/add" element={<AddBlock />} />
                <Route path="/blocks/:id/edit" element={<EditBlock />} />
                <Route path="/blocks/:id" element={<BlockDetail />} />
                <Route path="/agents" element={<AgentMaster />} />
                <Route path="/airlines" element={<AirlineMaster />} />
                <Route path="/allocations" element={<AllocateSeats />} />
                <Route path="/change-password" element={<ChangePassword />} />
                <Route
                  path="/users"
                  element={
                    <AdminRoute>
                      <UserManagement />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/audit"
                  element={
                    <AdminRoute>
                      <AuditTrail />
                    </AdminRoute>
                  }
                />
              </Route>
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
