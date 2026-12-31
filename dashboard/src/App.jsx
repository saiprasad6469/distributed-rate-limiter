
import { useState } from "react";

import DashboardLayout from "./components/layout/DashboardLayout";

import Overview from "./pages/Overview";
import Settings from "./pages/Settings";
import Gateways from "./pages/Gateways";
import LiveMonitoring from "./pages/LiveMonitoring";
import Analytics from "./pages/Analytics";
import ErrorMonitoring from "./pages/ErrorMonitoring";

function App() {
  const [activePage, setActivePage] = useState("Overview");

  const renderPage = () => {
    switch (activePage) {
      case "Overview":
        return <Overview />;

      case "Gateways":
        return <Gateways />;

      case "Configuration":
        return <Settings />;

      case "Live Monitoring":
        return <LiveMonitoring />;

      case "Analytics":
        return <Analytics />;

      case "Error Monitoring":
        return <ErrorMonitoring />;

      default:
        return <Overview />;
    }
  };

  return (
    <DashboardLayout
      activePage={activePage}
      setActivePage={setActivePage}
    >
      {renderPage()}
    </DashboardLayout>
  );
}

export default App;
