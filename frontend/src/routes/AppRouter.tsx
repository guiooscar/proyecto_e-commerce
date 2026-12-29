// organiza las rutas de la aplicación, incluyendo las rutas públicas y las rutas protegidas para usuarios autenticados y administradores.
import { Navigate, Route, Routes } from "react-router-dom";
import { AdminRoute } from "../components/auth/AdminRoute";
import { ProtectedRoute } from "../components/auth/ProtectedRoute";
import { MainLayout } from "../components/layout/MainLayout";
import { AccountPage } from "../pages/Account/AccountPage";
import { AdminPage } from "../pages/Admin/AdminPage";
import { CategoriesPage } from "../pages/Admin/CategoriesPage";
import { DashboardPage } from "../pages/Admin/DashboardPage";
import { ImagesPage } from "../pages/Admin/ImagesPage";
import { InventoryPage } from "../pages/Admin/InventoryPage";
import { OrdersPage } from "../pages/Admin/OrdersPage";
import { ProductsPage } from "../pages/Admin/ProductsPage";
import { VariantsPage } from "../pages/Admin/VariantsPage";
import { CartPage } from "../pages/Cart/CartPage";
import { CatalogPage } from "../pages/Catalog/CatalogPage";
import { CheckoutPage } from "../pages/Checkout/CheckoutPage";
import { HomePage } from "../pages/Home/HomePage";
import { LoginPage } from "../pages/Login/LoginPage";
import { ProductDetailPage } from "../pages/ProductDetail/ProductDetailPage";
import { RegisterPage } from "../pages/Register/RegisterPage";

// rutas de la aplicación, incluyendo rutas públicas y protegidas para usuarios autenticados y administradores.
export function AppRouter() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Panel administrativo independiente del layout público */}
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="variants" element={<VariantsPage />} />
        <Route path="images" element={<ImagesPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
