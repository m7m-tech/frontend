import React from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Smartphone } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import RouteXLogo from "../components/layout/RouteXLogo";
import { Button } from "../components/ui/kit";
import { isDriver, isSuperAdmin } from "../utils/roles";

/** Drivers (and admins) don't have a web dashboard here. */
const UnsupportedAccount = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isDriver(user) && !isSuperAdmin(user)) return <Navigate to="/account-under-review" replace />;

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-6 font-base">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <RouteXLogo className="mx-auto h-[19px] w-auto" />
        <span className="mx-auto mt-6 grid h-12 w-12 place-items-center rounded-xl bg-brand-soft">
          <Smartphone size={22} aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">{isDriver(user) ? "Drivers use the RouteX app" : "This account isn't for the web app"}</h1>
        <p className="mt-2 text-[13px] text-gray">
          {isDriver(user)
            ? "Your deliveries, join requests and proof photos are all in the RouteX mobile app. Sign in there with the same email."
            : "The RouteX web app is for businesses and delivery companies."}
        </p>
        <Button
          variant="outline"
          className="mt-6"
          onClick={() => {
            logout();
            navigate("/login", { replace: true });
          }}
        >
          Log out
        </Button>
      </div>
    </div>
  );
};

export default UnsupportedAccount;
