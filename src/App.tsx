import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/components/AdminLayout';
import { CommerceLayout } from '@/components/CommerceLayout';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { AdminBillingPage } from '@/pages/admin/AdminBillingPage';
import { AdminCommercesPage } from '@/pages/admin/AdminCommercesPage';
import { AdminCurrentAccountsPage } from '@/pages/admin/AdminCurrentAccountsPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminDistributionPage } from '@/pages/admin/AdminDistributionPage';
import { AdminDriversPage } from '@/pages/admin/AdminDriversPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { AdminStockInTransitPage } from '@/pages/admin/AdminStockInTransitPage';
import { AdminTripsPage } from '@/pages/admin/AdminTripsPage';
import { AdminVehiclesPage } from '@/pages/admin/AdminVehiclesPage';
import { DistributionLayout } from '@/pages/admin/DistributionLayout';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { PortalAccountPage } from '@/pages/portal/PortalAccountPage';
import { PortalCartPage } from '@/pages/portal/PortalCartPage';
import { PortalCatalogPage } from '@/pages/portal/PortalCatalogPage';
import { PortalOrdersPage } from '@/pages/portal/PortalOrdersPage';
import { PortalProfilePage } from '@/pages/portal/PortalProfilePage';

export function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Landing */}
            <Route path="/" element={<LandingPage />} />

            {/* Authentication */}
            <Route path="/login" element={<LoginPage />} />

            {/* Commerce Client Protected Portal */}
            <Route path="/portal" element={<CommerceLayout />}>
              <Route index element={<PortalCatalogPage />} />
              <Route path="catalogo" element={<PortalCatalogPage />} />
              <Route path="carrito" element={<PortalCartPage />} />
              <Route path="pedidos" element={<PortalOrdersPage />} />
              <Route path="cuenta" element={<PortalAccountPage />} />
              <Route path="perfil" element={<PortalProfilePage />} />
            </Route>

            {/* Legacy redirect for /commerce */}
            <Route path="/commerce/*" element={<Navigate to="/portal" replace />} />

            {/* Admin Protected Routes */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="pedidos" element={<AdminOrdersPage />} />
              <Route path="reparto" element={<DistributionLayout />}>
                <Route index element={<AdminDistributionPage />} />
                <Route path="viajes" element={<AdminTripsPage />} />
                <Route path="stock-transito" element={<AdminStockInTransitPage />} />
                <Route path="vehiculos" element={<AdminVehiclesPage />} />
                <Route path="repartidores" element={<AdminDriversPage />} />
              </Route>
              <Route path="comercios" element={<AdminCommercesPage />} />
              <Route path="cuentas-corrientes" element={<AdminCurrentAccountsPage />} />
              <Route path="productos" element={<AdminProductsPage />} />
              <Route path="facturacion" element={<AdminBillingPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
