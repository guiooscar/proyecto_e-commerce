import { Navigate, Route, Routes } from "react-router-dom";
import { AdminRoute } from "../components/auth/AdminRoute";
import { ProtectedRoute } from "../components/auth/ProtectedRoute";
import { MainLayout } from "../components/layout/MainLayout";
import { AccountPage } from "../pages/Account/AccountPage";
import { AdminPage } from "../pages/Admin/AdminPage";
import { CartPage } from "../pages/Cart/CartPage";
import { CatalogPage } from "../pages/Catalog/CatalogPage";
import { CheckoutPage } from "../pages/Checkout/CheckoutPage";
import { HomePage } from "../pages/Home/HomePage";
import { LoginPage } from "../pages/Login/LoginPage";
import { ProductDetailPage } from "../pages/ProductDetail/ProductDetailPage";
import { RegisterPage } from "../pages/Register/RegisterPage";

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
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
