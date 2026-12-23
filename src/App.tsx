import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ActionRoute } from '@/components/ActionRoute';
import { AdminLayout } from '@/components/AdminLayout';
import { CommerceLayout } from '@/components/CommerceLayout';
import { SalesLayout } from '@/components/SalesLayout';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { CompanyProvider } from '@/context/CompanyContext';
import { AdminBillingPage } from '@/pages/admin/AdminBillingPage';
import { AdminCommercesPage } from '@/pages/admin/AdminCommercesPage';
import { AdminCompanyPage } from '@/pages/admin/AdminCompanyPage';
import { AdminCurrentAccountsPage } from '@/pages/admin/AdminCurrentAccountsPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminDistributionPage } from '@/pages/admin/AdminDistributionPage';
import { AdminDriversPage } from '@/pages/admin/AdminDriversPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { AdminProfilesPage } from '@/pages/admin/AdminProfilesPage';
import { AdminStockInTransitPage } from '@/pages/admin/AdminStockInTransitPage';
import { AdminTripsPage } from '@/pages/admin/AdminTripsPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminVehiclesPage } from '@/pages/admin/AdminVehiclesPage';
import { DistributionLayout } from '@/pages/admin/DistributionLayout';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { PortalAccountPage } from '@/pages/portal/PortalAccountPage';
import { PortalCartPage } from '@/pages/portal/PortalCartPage';
import { PortalCatalogPage } from '@/pages/portal/PortalCatalogPage';
import { PortalOrdersPage } from '@/pages/portal/PortalOrdersPage';
import { PortalProfilePage } from '@/pages/portal/PortalProfilePage';
import { SalesCatalogPage } from '@/pages/sales/SalesCatalogPage';
import { SalesHomePage } from '@/pages/sales/SalesHomePage';

const AdminIndexLanding: React.FC = () => {
  const { canAny } = useAuth();

  if (canAny(['accounting:read'])) {
    return <AdminDashboardPage />;
  }
  if (canAny(['orders:read_all'])) return <Navigate to="/admin/pedidos" replace />;
  if (canAny(['commerces:read'])) return <Navigate to="/admin/comercios" replace />;
  if (canAny(['catalog:read'])) return <Navigate to="/admin/productos" replace />;
  if (canAny(['current_account:read_all']))
    return <Navigate to="/admin/cuentas-corrientes" replace />;
  if (canAny(['delivery:read_pool'])) return <Navigate to="/admin/reparto" replace />;
  if (canAny(['delivery:trips_read_all'])) return <Navigate to="/admin/reparto/viajes" replace />;
  if (canAny(['delivery:read_stock_transit']))
    return <Navigate to="/admin/reparto/stock-transito" replace />;
  if (canAny(['delivery:vehicles_read'])) return <Navigate to="/admin/reparto/vehiculos" replace />;
  if (canAny(['delivery:drivers_manage']))
    return <Navigate to="/admin/reparto/repartidores" replace />;
  if (canAny(['stock_purchases:read'])) return <Navigate to="/admin/facturacion" replace />;
  if (canAny(['profiles:read'])) return <Navigate to="/admin/perfiles" replace />;
  if (canAny(['users:read'])) return <Navigate to="/admin/usuarios" replace />;
  if (canAny(['company:update'])) return <Navigate to="/admin/empresa" replace />;

  return (
    <ActionRoute anyOf={['accounting:read']}>
      <AdminDashboardPage />
    </ActionRoute>
  );
};

export function App() {
  return (
    <CompanyProvider>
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

            {/* Sales (Encargado de Ventas) Independent Portal */}
            <Route path="/ventas" element={<SalesLayout />}>
              <Route index element={<SalesHomePage />} />
              <Route
                path="pedidos"
                element={
                  <ActionRoute anyOf={['orders:read_all']}>
                    <AdminOrdersPage />
                  </ActionRoute>
                }
              />
              <Route
                path="comercios"
                element={
                  <ActionRoute anyOf={['commerces:read']}>
                    <AdminCommercesPage />
                  </ActionRoute>
                }
              />
              <Route
                path="catalogo"
                element={
                  <ActionRoute anyOf={['catalog:read']}>
                    <SalesCatalogPage />
                  </ActionRoute>
                }
              />
            </Route>
            <Route path="/sales/*" element={<Navigate to="/ventas" replace />} />

            {/* Admin Protected Routes */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminIndexLanding />} />
              <Route
                path="pedidos"
                element={
                  <ActionRoute anyOf={['orders:read_all']}>
                    <AdminOrdersPage />
                  </ActionRoute>
                }
              />
              <Route
                path="reparto"
                element={
                  <ActionRoute
                    anyOf={[
                      'delivery:read_pool',
                      'delivery:trips_read_all',
                      'delivery:read_stock_transit',
                      'delivery:vehicles_read',
                      'delivery:drivers_manage',
                    ]}
                  >
                    <DistributionLayout />
                  </ActionRoute>
                }
              >
                <Route
                  index
                  element={
                    <ActionRoute anyOf={['delivery:read_pool']}>
                      <AdminDistributionPage />
                    </ActionRoute>
                  }
                />
                <Route
                  path="viajes"
                  element={
                    <ActionRoute anyOf={['delivery:trips_read_all', 'delivery:trips_read_assigned']}>
                      <AdminTripsPage />
                    </ActionRoute>
                  }
                />
                <Route
                  path="stock-transito"
                  element={
                    <ActionRoute anyOf={['delivery:read_stock_transit']}>
                      <AdminStockInTransitPage />
                    </ActionRoute>
                  }
                />
                <Route
                  path="vehiculos"
                  element={
                    <ActionRoute anyOf={['delivery:vehicles_read']}>
                      <AdminVehiclesPage />
                    </ActionRoute>
                  }
                />
                <Route
                  path="repartidores"
                  element={
                    <ActionRoute anyOf={['delivery:drivers_manage']}>
                      <AdminDriversPage />
                    </ActionRoute>
                  }
                />
              </Route>
              <Route
                path="comercios"
                element={
                  <ActionRoute anyOf={['commerces:read']}>
                    <AdminCommercesPage />
                  </ActionRoute>
                }
              />
              <Route
                path="cuentas-corrientes"
                element={
                  <ActionRoute anyOf={['current_account:read_all']}>
                    <AdminCurrentAccountsPage />
                  </ActionRoute>
                }
              />
              <Route
                path="productos"
                element={
                  <ActionRoute anyOf={['catalog:read']}>
                    <AdminProductsPage />
                  </ActionRoute>
                }
              />
              <Route
                path="facturacion"
                element={
                  <ActionRoute anyOf={['accounting:read', 'stock_purchases:read']}>
                    <AdminBillingPage />
                  </ActionRoute>
                }
              />
              <Route
                path="perfiles"
                element={
                  <ActionRoute anyOf={['profiles:read']}>
                    <AdminProfilesPage />
                  </ActionRoute>
                }
              />
              <Route
                path="usuarios"
                element={
                  <ActionRoute anyOf={['users:read']}>
                    <AdminUsersPage />
                  </ActionRoute>
                }
              />
              <Route
                path="empresa"
                element={
                  <ActionRoute anyOf={['company:update']}>
                    <AdminCompanyPage />
                  </ActionRoute>
                }
              />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
    </CompanyProvider>
  );
}

export default App;
