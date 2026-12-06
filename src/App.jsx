import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Login from "./sections/Login";
import Register from "./sections/Register";
import EmailVerification from "./sections/EmailVerification";
import ForgotPassword from "./sections/ForgotPassword";
import ResetCode from "./sections/ResetCode";
import ResetPassword from "./sections/ResetPassword";
import AccountUnderReview from "./sections/AccountUnderReview";
import WhatsAppSetup from "./sections/WhatsAppSetup";
import UnsupportedAccount from "./sections/UnsupportedAccount";
import AppShell from "./components/shell/AppShell";
import Home from "./sections/Home";
import Orders from "./sections/Orders";
import NewOrder from "./sections/NewOrder";
import OrderDetails from "./sections/OrderDetails";
import Insights from "./sections/Insights";
import DeliveryPartner from "./sections/DeliveryPartner";
import Calendar from "./sections/Calendar";
import Settings from "./sections/Settings";
import Help from "./sections/Help";
import ContactSupport from "./sections/ContactSupport";
import FleetHome from "./sections/fleet/FleetHome";
import FleetDrivers from "./sections/fleet/FleetDrivers";
import FleetOrders from "./sections/fleet/FleetOrders";
import FleetOrderDetails from "./sections/fleet/FleetOrderDetails";
import FleetBusinesses from "./sections/fleet/FleetBusinesses";
import FleetDriverDetails from "./sections/fleet/FleetDriverDetails";
import FleetLive from "./sections/fleet/FleetLive";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Auth — every screen here fits one viewport, no scrolling */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verification" element={<EmailVerification />} />
        <Route path="/email-forgot-password" element={<ForgotPassword />} />
        <Route path="/password-email-verification" element={<ResetCode />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/account-under-review" element={<AccountUnderReview />} />
        <Route path="/whatsapp-setup" element={<WhatsAppSetup />} />
        <Route path="/unsupported-account" element={<UnsupportedAccount />} />

        {/* Signed-in app (sidebar shell) */}
        <Route element={<AppShell />}>
          {/* Business owner */}
          <Route path="/dashboard" element={<Home />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/new" element={<NewOrder />} />
          <Route path="/orders/:orderId" element={<OrderDetails />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/delivery-partner" element={<DeliveryPartner />} />
          <Route path="/calendar" element={<Calendar />} />

          {/* Delivery company */}
          <Route path="/fleet" element={<FleetHome />} />
          <Route path="/fleet/orders" element={<FleetOrders />} />
          <Route path="/fleet/orders/:orderId" element={<FleetOrderDetails />} />
          <Route path="/fleet/live" element={<FleetLive />} />
          <Route path="/fleet/businesses" element={<FleetBusinesses />} />
          <Route path="/fleet/drivers" element={<FleetDrivers />} />
          <Route path="/fleet/drivers/:driverId" element={<FleetDriverDetails />} />

          {/* Both */}
          <Route path="/settings" element={<Settings />} />
          <Route path="/help" element={<Help />} />
          <Route path="/help/contact" element={<ContactSupport />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
