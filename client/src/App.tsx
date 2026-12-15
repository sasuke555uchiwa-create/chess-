import React from "react";
import { Route, Switch } from "wouter";
import { Toaster } from "sonner";
import { AuthProvider } from "./contexts/AuthContext";
import Home from "./pages/Home";

export default function App() {
  return (
    <AuthProvider>
      <Toaster
        position="bottom-center"
        toastOptions={{
          style: {
            background: "#041E2E",
            color: "#E6F2F8",
            border: "1px solid rgba(32, 197, 199, 0.35)",
            fontFamily: "IBM Plex Sans Arabic, sans-serif",
          },
        }}
      />
      <Switch>
        <Route path="/" component={Home} />
        <Route component={Home} />
      </Switch>
    </AuthProvider>
  );
}

