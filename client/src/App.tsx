import type { ReactElement } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DashboardPage } from "./pages/dashboard-page";
import { FridgePage } from "./pages/fridge-page";
import { UploadPage } from "./pages/upload-page";

/**
 * Client router. Data fetching is wired in later PRs.
 */
export function App(): ReactElement {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/fridges/:fridgeKey" element={<FridgePage />} />
        <Route path="/upload" element={<UploadPage />} />
      </Routes>
    </BrowserRouter>
  );
}
